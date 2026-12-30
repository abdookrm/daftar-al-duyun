import { hasBackupData } from "./backup-import.js";
import { decryptBackupState, isEncryptedBackup } from "./backup-crypto.js";
import { TELEGRAM_MAX_BACKUP_BYTES } from "./cloud-config.js";
import { parseStatsSnapshot } from "./stats-core.js";
import { assertStateIntegrity } from "./state.js";
import {
  mergeTelegramFileHistory,
  parseBackupProofFromCaption,
} from "./cloud-core.js";
import { fetchWithTimeout, LONG_TIMEOUT_MS } from "./net.js";

export const DEFAULT_TELEGRAM_WORKER_URL =
  "https://daftar-telegram-worker.abdookrm.workers.dev";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

const parseTelegramWorkerUrl = (value) => {
  const raw = String(value || "").trim() || DEFAULT_TELEGRAM_WORKER_URL;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw)
    ? raw
    : `https://${raw}`;
  let url;
  try {
    url = new URL(candidate);
  } catch (error) {
    throw new Error("عنوان خادم تيليجرام غير صالح.");
  }
  if (url.username || url.password)
    throw new Error("عنوان خادم تيليجرام غير صالح.");
  if (
    url.protocol !== "https:" &&
    !(url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname))
  )
    throw new Error(
      "يجب استخدام اتصال HTTPS لخادم تيليجرام، باستثناء localhost للاختبار.",
    );
  return url.toString().replace(/\/+$/, "");
};

export const telegramWorkerUrl = (value) => {
  try {
    return parseTelegramWorkerUrl(value);
  } catch (error) {
    return DEFAULT_TELEGRAM_WORKER_URL;
  }
};

export const requireTelegramWorkerUrl = (value) =>
  parseTelegramWorkerUrl(value);

const errorText = (status, payload) => {
  const text = String(payload?.error || payload?.description || "").trim();
  if (text) return text;
  if (status === 401 || status === 403)
    return "جلسة ربط تيليجرام غير صالحة. أعد ربط المحادثة.";
  return "تعذّر الاتصال بخادم النسخ السحابي.";
};

// Beta builds use the production endpoints. The beta-only Worker paths remain
// available for explicit developer tests, but the app never selects them.
export const apiPath = (path) => path;

const request = async (
  workerUrl,
  path,
  { deviceToken = "", method = "GET", body, headers = {}, timeoutMs = 0 } = {},
) => {
  const controller =
    timeoutMs > 0 && typeof AbortController !== "undefined"
      ? new AbortController()
      : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  let response;
  try {
    response = await fetch(`${requireTelegramWorkerUrl(workerUrl)}${path}`, {
      method,
      headers: {
        ...(deviceToken ? { Authorization: `Bearer ${deviceToken}` } : null),
        ...headers,
      },
      body,
      ...(controller ? { signal: controller.signal } : null),
    });
  } catch (error) {
    if (error?.name === "AbortError")
      throw new Error(
        "انتهت مهلة الاتصال بالخادم. تحقق من الشبكة وأعد المحاولة.",
      );
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok) {
    const error = new Error(errorText(response.status, payload));
    error.status = response.status;
    error.code = String(payload?.code || "");
    throw error;
  }
  return payload;
};

const normalizeEntry = (entry) => {
  const caption = String(entry?.caption || "");
  const proof = parseBackupProofFromCaption(caption);
  return {
    messageId: String(entry?.messageId || ""),
    kind: entry?.kind === "stats" ? "stats" : "database",
    chatId: String(entry?.chatId || ""),
    fileId: String(entry?.fileId || ""),
    fileName: String(entry?.fileName || ""),
    date: String(entry?.date || ""),
    ...(proof ? { proof } : null),
  };
};

export async function startTelegramLink(
  workerUrl,
  clientSecret = "",
  context = {},
) {
  const body = {
    ...(clientSecret ? { clientSecret } : {}),
    ...(context.platform
      ? { platform: String(context.platform).slice(0, 32) }
      : {}),
    ...(context.appVersion
      ? { appVersion: String(context.appVersion).slice(0, 40) }
      : {}),
  };
  const payload = await request(workerUrl, "/api/link/start", {
    method: "POST",
    headers: Object.keys(body).length
      ? { "content-type": "application/json" }
      : {},
    body: Object.keys(body).length ? JSON.stringify(body) : undefined,
  });
  return {
    code: String(payload.code || ""),
    url: String(payload.url || ""),
    appUrl: String(payload.appUrl || payload.url || ""),
    expiresIn: Number(payload.expiresIn) || 600,
  };
}

const chatProfile = (chat = {}) => {
  const firstName = String(chat.firstName || "");
  const lastName = String(chat.lastName || "");
  const name =
    String(chat.name || "") ||
    [firstName, lastName].filter(Boolean).join(" ") ||
    String(chat.title || "");
  return {
    chatId: String(chat.chatId || ""),
    userId: String(chat.userId || chat.chatId || ""),
    name,
    title: String(chat.title || name),
    firstName,
    lastName,
    username: String(chat.username || ""),
    avatar: String(chat.avatar || ""),
  };
};

export async function pollTelegramLink(workerUrl, code, clientSecret = "") {
  const value = String(code || "")
    .trim()
    .toUpperCase();
  if (!value) throw new Error("أدخل كود الربط أولًا.");
  const query = new URLSearchParams({ code: value });
  if (clientSecret) query.set("secret", clientSecret);
  const payload = await request(
    workerUrl,
    `/api/link/status?${query.toString()}`,
  );
  if (!payload.linked)
    return {
      linked: false,
      pending: Boolean(payload.pending),
      rejected: Boolean(payload.rejected),
      pendingChat: payload.pendingChat
        ? {
            chatId: String(payload.pendingChat.chatId || ""),
            name: String(payload.pendingChat.name || ""),
            username: String(payload.pendingChat.username || ""),
          }
        : null,
    };
  return {
    linked: true,
    deviceToken: String(payload.deviceToken || ""),
    chat: chatProfile(payload.chat),
  };
}

export async function cancelTelegramLink(workerUrl, code, clientSecret = "") {
  const value = String(code || "")
    .trim()
    .toUpperCase();
  if (!value) throw new Error("أدخل كود الربط أولًا.");
  const payload = await request(workerUrl, "/api/link/cancel", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code: value, clientSecret }),
  });
  return Boolean(payload.cancelled);
}

export async function validateTelegramWorker(workerUrl, deviceToken) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  const payload = await request(workerUrl, "/api/me", { deviceToken });
  return chatProfile(payload.chat);
}

export async function getTelegramStatus(workerUrl, deviceToken) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  const payload = await request(workerUrl, apiPath("/api/status"), {
    deviceToken,
  });
  return {
    chat: chatProfile(payload.chat),
    database: payload.database || null,
    stats: payload.stats || null,
  };
}

export async function uploadWorkerFile({
  workerUrl,
  deviceToken,
  file,
  fileName,
  kind = "database",
  caption = "",
  stats = null,
  revision = 0,
  baseRevision = 0,
  deviceId = "",
  force = false,
} = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  if (!file) throw new Error("ملف النسخة غير صالح.");
  if (Number(file.size || 0) > TELEGRAM_MAX_BACKUP_BYTES)
    throw new Error(
      "حجم النسخة أكبر من 8 ميجابايت. احذف بعض السجلات القديمة ثم أعد المحاولة.",
    );
  const name = String(fileName || file.name || "backup.json");
  const form = new FormData();
  form.append("file", file, name);
  form.append("fileName", name);
  form.append("kind", kind === "stats" ? "stats" : "database");
  if (caption) form.append("caption", caption);
  if (stats)
    form.append(
      "stats",
      typeof stats === "string" ? stats : JSON.stringify(stats),
    );
  if (revision)
    form.append("revision", String(Math.max(0, Number(revision) || 0)));
  if (baseRevision)
    form.append("baseRevision", String(Math.max(0, Number(baseRevision) || 0)));
  if (deviceId) form.append("deviceId", String(deviceId));
  if (force) form.append("force", "1");
  const payload = await request(workerUrl, apiPath("/api/backup"), {
    deviceToken,
    method: "POST",
    body: form,
  });
  const backup = payload.backup || {};
  return {
    message_id: Number(backup.messageId || payload.messageId || 0),
    date: Number(backup.date || 0),
    caption: String(backup.caption || caption),
    document: {
      file_id: String(backup.fileId || payload.fileId || ""),
      file_name: String(backup.fileName || name),
    },
    backup: normalizeEntry(backup),
  };
}

export async function uploadMiniAppSummary({
  workerUrl,
  deviceToken,
  summary,
} = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  if (!summary) throw new Error("ملخص اللوحة غير صالح.");
  const payload = await request(workerUrl, apiPath("/api/miniapp/summary"), {
    deviceToken,
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ summary }),
  });
  return { updatedAt: String(payload.updatedAt || "") };
}

export async function uploadWorkerSnapshot({
  workerUrl,
  deviceToken,
  file,
  fileName,
  schemaVersion = 1,
  appVersion = "",
  deviceId = "",
  sha256 = "",
  caption = "",
  revision = 0,
  baseRevision = 0,
} = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  if (!file) throw new Error("ملف اللقطة غير صالح.");
  if (Number(file.size || 0) > TELEGRAM_MAX_BACKUP_BYTES)
    throw new Error(
      "حجم اللقطة أكبر من 8 ميجابايت. احذف بعض السجلات القديمة ثم أعد المحاولة.",
    );
  const name = String(fileName || file.name || "daftar-al-duyun-full.json");
  const form = new FormData();
  form.append("file", file, name);
  form.append("fileName", name);
  form.append("schemaVersion", String(Math.max(1, Number(schemaVersion) || 1)));
  if (appVersion) form.append("appVersion", String(appVersion));
  if (deviceId) form.append("deviceId", String(deviceId));
  if (sha256) form.append("sha256", String(sha256));
  if (revision)
    form.append("revision", String(Math.max(0, Number(revision) || 0)));
  if (baseRevision)
    form.append("baseRevision", String(Math.max(0, Number(baseRevision) || 0)));
  if (caption) form.append("caption", String(caption));
  const payload = await request(workerUrl, apiPath("/api/cloud/v2/snapshot"), {
    deviceToken,
    method: "POST",
    body: form,
  });
  return {
    snapshot: payload.snapshot || null,
    backup: payload.backup || null,
    storage: String(payload.storage || ""),
    sha256: String(payload.sha256 || ""),
  };
}

export async function listTelegramSnapshots({ workerUrl, deviceToken } = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  const payload = await request(workerUrl, apiPath("/api/cloud/v2/snapshots"), {
    deviceToken,
  });
  return {
    snapshots: Array.isArray(payload.snapshots) ? payload.snapshots : [],
    storage: String(payload.storage || ""),
  };
}

export async function latestTelegramSnapshot({ workerUrl, deviceToken } = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  const payload = await request(
    workerUrl,
    apiPath("/api/cloud/v2/snapshot/latest"),
    { deviceToken },
  );
  return {
    snapshot: payload.snapshot || null,
    storage: String(payload.storage || ""),
  };
}

export async function listTelegramBackups({
  workerUrl,
  deviceToken,
  kind = "database",
} = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  const query = kind ? `?kind=${encodeURIComponent(kind)}` : "";
  const payload = await request(workerUrl, apiPath(`/api/backups${query}`), {
    deviceToken,
  });
  return (Array.isArray(payload.backups) ? payload.backups : [])
    .map(normalizeEntry)
    .filter((entry) => entry.messageId && (!kind || entry.kind === kind))
    .sort((left, right) => Number(left.date) - Number(right.date));
}

export async function findTelegramBackup({
  workerUrl,
  deviceToken,
  kind = "database",
} = {}) {
  const entries = await listTelegramBackups({ workerUrl, deviceToken, kind });
  const found = entries[entries.length - 1];
  if (found) return found;
  throw new Error(
    kind === "stats"
      ? "لم يتم العثور على ملف إحصائيات في محادثة تيليجرام المرتبطة."
      : "لم يتم العثور على نسخة قاعدة بيانات في محادثة تيليجرام المرتبطة.",
  );
}

const downloadWorkerFile = async ({
  workerUrl,
  deviceToken,
  messageId,
  fileId,
  fileName,
  kind,
} = {}) => {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  let target = {
    messageId: String(messageId || ""),
    fileId: String(fileId || ""),
    fileName: String(fileName || ""),
  };
  if (!target.messageId) {
    const entries = await listTelegramBackups({ workerUrl, deviceToken, kind });
    const found = target.fileId
      ? entries.find((entry) => entry.fileId === target.fileId)
      : entries[entries.length - 1];
    if (!found)
      throw new Error(
        kind === "stats"
          ? "لم يتم العثور على ملف إحصائيات في محادثة تيليجرام."
          : "لم يتم العثور على نسخة قاعدة بيانات في محادثة تيليجرام.",
      );
    target = found;
  }
  const response = await fetchWithTimeout(
    `${requireTelegramWorkerUrl(workerUrl)}${apiPath(
      `/api/backup/${encodeURIComponent(target.messageId)}`,
    )}`,
    { headers: { Authorization: `Bearer ${deviceToken}` } },
    LONG_TIMEOUT_MS,
  );
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(errorText(response.status, payload));
  }
  const declared = Number(response.headers?.get?.("content-length") || 0);
  if (declared > TELEGRAM_MAX_BACKUP_BYTES)
    throw new Error("النسخة الاحتياطية أكبر من الحد المسموح.");
  const text = await response.text();
  if (text.length > TELEGRAM_MAX_BACKUP_BYTES)
    throw new Error("النسخة الاحتياطية أكبر من الحد المسموح.");
  return {
    text,
    name: target.fileName || "backup.json",
    fileId: target.fileId,
    messageId: target.messageId,
  };
};

export async function downloadTelegramBackup({
  workerUrl,
  deviceToken,
  messageId,
  fileId,
  fileName,
  pin = "",
} = {}) {
  const file = await downloadWorkerFile({
    workerUrl,
    deviceToken,
    messageId,
    fileId,
    fileName,
    kind: "database",
  });
  const encrypted = isEncryptedBackup(file.text);
  let state;
  if (encrypted) {
    state = await decryptBackupState(file.text, pin);
  } else {
    try {
      state = JSON.parse(file.text);
    } catch (error) {
      throw new Error(
        "الملف المرفوع في تيليجرام ليس نسخة احتياطية JSON صالحة.",
      );
    }
  }
  if (!hasBackupData(state))
    throw new Error("الملف المرفوع في تيليجرام لا يحتوي بيانات دفتر الديون.");
  assertStateIntegrity(state);
  return {
    state,
    encrypted,
    name: file.name,
    fileId: file.fileId,
    messageId: file.messageId,
  };
}

export async function downloadTelegramStats({
  workerUrl,
  deviceToken,
  messageId,
  fileId,
  fileName,
} = {}) {
  const file = await downloadWorkerFile({
    workerUrl,
    deviceToken,
    messageId,
    fileId,
    fileName,
    kind: "stats",
  });
  try {
    return {
      stats: parseStatsSnapshot(file.text),
      name: file.name,
      fileId: file.fileId,
      messageId: file.messageId,
    };
  } catch (error) {
    throw new Error("الملف المرفوع في تيليجرام لا يحتوي إحصائيات صالحة.");
  }
}

export async function deleteTelegramMessage({
  workerUrl,
  deviceToken,
  messageId,
} = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  if (!messageId) throw new Error("بيانات الرسالة غير مكتملة.");
  try {
    await request(
      workerUrl,
      apiPath(`/api/backup/${encodeURIComponent(messageId)}`),
      {
        deviceToken,
        method: "DELETE",
      },
    );
  } catch (error) {
    if (
      error?.status === 404 ||
      /غير موجود|not found|message to delete/i.test(
        String(error?.message || ""),
      )
    ) {
      return true;
    }
    throw error;
  }
  return true;
}

export async function cleanupTelegramFiles({
  workerUrl,
  deviceToken,
  history = [],
} = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  const entries = await listTelegramBackups({
    workerUrl,
    deviceToken,
    kind: "",
  });
  const merged = mergeTelegramFileHistory(history, entries);
  const latest = {};
  for (const entry of entries) {
    const current = latest[entry.kind];
    if (!current || Number(entry.messageId) > Number(current.messageId))
      latest[entry.kind] = entry;
  }
  const liveKinds = new Set(entries.map((entry) => entry.kind));
  for (const entry of merged) {
    if (liveKinds.has(entry.kind)) continue;
    const current = latest[entry.kind];
    if (!current || Number(entry.messageId) > Number(current.messageId))
      latest[entry.kind] = entry;
  }
  const keep = new Set(
    Object.values(latest)
      .filter(Boolean)
      .map((entry) => String(entry.messageId)),
  );
  let deleted = 0;
  let failed = 0;
  const remaining = [];
  for (const entry of merged) {
    if (keep.has(String(entry.messageId))) {
      remaining.push(entry);
      continue;
    }
    try {
      await deleteTelegramMessage({
        workerUrl,
        deviceToken,
        messageId: entry.messageId,
      });
      deleted += 1;
    } catch (error) {
      failed += 1;
      remaining.push(entry);
    }
  }
  return {
    deleted,
    failed,
    kept: latest,
    history: mergeTelegramFileHistory(remaining),
  };
}

export async function unlinkTelegramWorker({ workerUrl, deviceToken } = {}) {
  if (!String(deviceToken || "").trim()) return false;
  await request(workerUrl, "/api/unlink", {
    deviceToken,
    method: "POST",
  });
  return true;
}

export async function listTelegramDevices({ workerUrl, deviceToken } = {}) {
  if (!String(deviceToken || "").trim()) return [];
  const payload = await request(workerUrl, apiPath("/api/devices"), {
    deviceToken,
  });
  const devices = Array.isArray(payload?.devices) ? payload.devices : [];
  return devices.map((item) => ({
    id: String(item?.id || ""),
    platform: String(item?.platform || ""),
    appVersion: String(item?.appVersion || ""),
    linkedAt: Number(item?.linkedAt) || 0,
    current: item?.current === true,
  }));
}

export async function revokeTelegramDevice({ workerUrl, deviceToken, id } = {}) {
  if (!String(deviceToken || "").trim())
    throw new Error("اربط محادثة تيليجرام أولًا.");
  if (!String(id || "").trim()) throw new Error("معرّف الجهاز غير صالح.");
  await request(workerUrl, apiPath("/api/devices/revoke"), {
    deviceToken,
    method: "POST",
    body: JSON.stringify({ id }),
  });
  return true;
}

export async function resolveTelegramChatPhoto() {
  return "";
}

export async function sendErrorLog(workerUrl, log, context = {}) {
  const body = JSON.stringify({
    log: String(log || "").slice(0, 500000),
    appVersion: String(context.appVersion || "").slice(0, 40),
    platform: String(context.platform || "").slice(0, 32),
    locale: String(context.locale || "").slice(0, 12),
    at: Date.now(),
  });
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const payload = await request(workerUrl, "/api/developer/error-log", {
        method: "POST",
        headers: { "content-type": "application/json" },
        timeoutMs: 30000,
        body,
      });
      return {
        sent: Boolean(payload.sent),
        messageId: Number(payload.messageId) || 0,
      };
    } catch (error) {
      lastError = error;
      const retry =
        attempt === 0 && (!error?.status || Number(error.status) >= 500);
      if (!retry) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
  throw lastError;
}
