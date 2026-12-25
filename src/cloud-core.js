import { hasBackupData } from "./backup-import.js";
import { TELEGRAM_MAX_BACKUP_BYTES } from "./cloud-config.js";
import { localDateKey } from "./format.js";
import { parseStatsSnapshot } from "./stats-core.js";
import { assertStateIntegrity } from "./state.js";
import { fetchWithTimeout, LONG_TIMEOUT_MS } from "./net.js";

export const normalizeTelegramUsername = (value) =>
  String(value || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();

export const telegramUrl = (token, method) =>
  `https://api.telegram.org/bot${String(token || "").trim()}/${method}`;

export const telegramFileUrl = (token, filePath) =>
  `https://api.telegram.org/file/bot${String(token || "").trim()}/${String(
    filePath || "",
  ).replace(/^\/+/, "")}`;

export const BACKUP_PROOF_MARKER = "DAD-BACKUP:";

export const backupCaption = (title, proof) =>
  proof
    ? `${String(title || "").trim()}\n${BACKUP_PROOF_MARKER}${JSON.stringify(proof)}`
    : String(title || "").trim();

export const parseBackupProofFromCaption = (caption) => {
  const text = String(caption || "");
  const index = text.indexOf(BACKUP_PROOF_MARKER);
  if (index < 0) return null;
  const match = text.slice(index + BACKUP_PROOF_MARKER.length).match(/\{.*\}/);
  if (!match) return null;
  try {
    const proof = JSON.parse(match[0]);
    return proof && typeof proof === "object" ? proof : null;
  } catch (error) {
    return null;
  }
};

export const backupTimestamp = (value) => {
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0)
    return numeric < 1e12 ? numeric * 1000 : numeric;
  const parsed = new Date(String(value || "")).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

export const backupFileName = (prefix, date = new Date()) =>
  `${prefix}-${localDateKey(date)}.json`;

export function parseTelegramChat(payload, username, startCode = "") {
  if (!payload?.ok || !Array.isArray(payload.result))
    throw new Error("استجابة تيليجرام غير صالحة");
  const wanted = normalizeTelegramUsername(username);
  const code = String(startCode || "").trim();
  const updates = payload.result.slice().reverse();
  for (const update of updates) {
    const message = update?.message || update?.channel_post;
    const chat = message?.chat;
    if (!chat) continue;
    if (chat.type !== "private") continue;
    const text = String(message?.text || message?.caption || "");
    if (code && !text.includes(code)) continue;
    const from = message?.from || {};
    const candidates = [from.username, chat.username].map(
      normalizeTelegramUsername,
    );
    if (wanted && !candidates.includes(wanted)) continue;
    return {
      chatId: String(chat.id),
      title:
        chat.title ||
        [from.first_name, from.last_name].filter(Boolean).join(" ") ||
        chat.username ||
        String(chat.id),
      username: from.username || chat.username || "",
      photoFileId:
        chat.photo?.big_file_id || chat.photo?.small_file_id || "",
    };
  }
  throw new Error(
    code
      ? "لم يتم العثور على محادثة بهذا الكود. أرسل /start والكود إلى البوت من حسابك الخاص ثم أعد المحاولة."
      : wanted
        ? "لم يتم العثور على محادثة خاصة بهذا المعرف. أرسل رسالة إلى البوت أولًا ثم أعد المحاولة."
        : "لم يتم العثور على محادثة خاصة. أرسل /start إلى البوت أولًا ثم أعد المحاولة.",
  );
}

export function parseTelegramMe(payload) {
  if (!payload?.ok || !payload.result?.is_bot)
    throw new Error("توكن البوت غير صالح");
  return {
    id: String(payload.result.id),
    username: payload.result.username || "",
    name:
      [payload.result.first_name, payload.result.last_name]
        .filter(Boolean)
        .join(" ") || payload.result.username || "Telegram bot",
  };
}

export function telegramErrorText(status, payload) {
  if (status === 401 || status === 404)
    return "توكن البوت غير صالح. انسخ التوكن كاملًا من BotFather.";
  if (status === 429)
    return "طلبات تيليجرام كثيرة الآن. انتظر قليلًا ثم أعد المحاولة.";
  return (
    String(payload?.description || "").trim() ||
    "تعذّر الاتصال بتيليجرام. تحقق من الاتصال بالإنترنت."
  );
}


const stripHistoryProofs = (history) =>
  Array.isArray(history)
    ? history.map((entry) => {
        if (!entry || typeof entry !== "object") return entry;
        const { proof: _proof, ...rest } = entry;
        return rest;
      })
    : [];

export const redactBackupState = (state, proof) => {
  const history = state?.settings?.cloud?.telegramFileHistory;
  return {
    ...state,
    settings: {
      ...(state?.settings || {}),
      cloud: {
        ...(state?.settings?.cloud || {}),
        telegramToken: "",
        telegramDeviceToken: "",
        telegramAccountToken: "",
        telegramChatAvatar: "",
        telegramBackupProof: proof || "",
        ...(Array.isArray(history)
          ? { telegramFileHistory: stripHistoryProofs(history) }
          : null),
      },
    },
  };
};

const isJsonDocument = (item) =>
  /\.json$/i.test(item.fileName) || item.mimeType === "application/json";

const isStatsDocument = (item) =>
  /(^|[-_])stats([-_.]|$)/i.test(item.fileName);

const isDatabaseDocument = (item) =>
  /^daftar-al-duyun-(db-)?\d{4}-\d{2}-\d{2}\.json$/i.test(
    String(item.fileName || ""),
  );

const isBackupDocument = (item) =>
  isDatabaseDocument(item) || isStatsDocument(item);

export const TELEGRAM_HISTORY_LIMIT = 50;

export const mergeTelegramFileHistory = (
  history,
  entries = [],
  removeIds = [],
) => {
  const removed = new Set(
    (Array.isArray(removeIds) ? removeIds : []).map((id) => String(id)),
  );
  const merged = new Map();
  for (const entry of [
    ...(Array.isArray(history) ? history : []),
    ...(Array.isArray(entries) ? entries : []),
  ]) {
    const messageId = String(entry?.messageId ?? entry?.message_id ?? "");
    if (!messageId || removed.has(messageId)) continue;
    const proof =
      entry.proof && typeof entry.proof === "object" ? entry.proof : null;
    merged.set(messageId, {
      messageId,
      kind: entry.kind === "stats" ? "stats" : "database",
      chatId: String(entry.chatId ?? entry.chat_id ?? ""),
      fileId: String(entry.fileId ?? entry.file_id ?? ""),
      fileName: String(entry.fileName ?? entry.file_name ?? ""),
      date: String(entry.date ?? entry.at ?? ""),
      ...(proof ? { proof } : null),
    });
  }
  return [...merged.values()].slice(-TELEGRAM_HISTORY_LIMIT);
};

export function parseTelegramDocuments(payload, chatId) {
  if (!payload?.ok || !Array.isArray(payload.result))
    throw new Error("استجابة تيليجرام غير صالحة");
  const wanted = String(chatId || "").trim();
  const documents = [];
  for (const update of payload.result) {
    const message = update?.message || update?.channel_post;
    const document = message?.document;
    if (!document?.file_id) continue;
    if (wanted && String(message.chat?.id) !== wanted) continue;
    const fileName = String(document.file_name || "backup.json");
    const proof = parseBackupProofFromCaption(message.caption);
    documents.push({
      fileId: String(document.file_id),
      fileName,
      mimeType: String(document.mime_type || ""),
      messageId: message.message_id,
      date: message.date,
      kind: isStatsDocument({ fileName }) ? "stats" : "database",
      fromBot: Boolean(message.from?.is_bot),
      ...(proof ? { proof } : null),
    });
  }
  return documents;
}

export function parseTelegramBackup(payload, chatId, { kind = "database" } = {}) {
  const wanted = String(chatId || "").trim();
  const documents = parseTelegramDocuments(payload, chatId);
  const jsonDocuments = documents.filter(isJsonDocument);
  const matching = jsonDocuments.filter((item) =>
    kind === "stats" ? isStatsDocument(item) : isDatabaseDocument(item),
  );
  const chosen = matching[matching.length - 1];
  if (chosen) return chosen;
  throw new Error(
    kind === "stats"
      ? "لم يتم العثور على ملف إحصائيات في محادثة تيليجرام المرتبطة. ارفع الإحصائيات أولًا."
      : wanted
        ? "لم يتم العثور على نسخة قاعدة بيانات في محادثة تيليجرام المرتبطة. ارفع النسخة أولًا."
        : "لم يتم العثور على نسخة قاعدة بيانات. اربط المحادثة وارفع النسخة أولًا.",
  );
}

export async function findTelegramBackup({ token, chatId, kind = "database" } = {}) {
  if (!String(token || "").trim()) throw new Error("أدخل توكن البوت أولًا");
  const response = await fetchWithTimeout(
    `${telegramUrl(token, "getUpdates")}?limit=100&allowed_updates=${encodeURIComponent(
      JSON.stringify(["message", "channel_post"]),
    )}`,
  );
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return parseTelegramBackup(payload, chatId, { kind });
}

export async function listTelegramBackups({
  token,
  chatId,
  kind = "database",
} = {}) {
  if (!String(token || "").trim()) throw new Error("أدخل توكن البوت أولًا");
  const response = await fetchWithTimeout(
    `${telegramUrl(token, "getUpdates")}?limit=100&allowed_updates=${encodeURIComponent(
      JSON.stringify(["message", "channel_post"]),
    )}`,
  );
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return parseTelegramDocuments(payload, chatId)
    .filter(isJsonDocument)
    .filter((item) =>
      kind === "stats" ? isStatsDocument(item) : isDatabaseDocument(item),
    )
    .sort((left, right) => Number(left.date || 0) - Number(right.date || 0));
}

export async function resolveTelegramChatPhoto({
  token,
  chatId,
  photoFileId,
} = {}) {
  if (!String(token || "").trim() || !chatId) return "";
  let fileId = String(photoFileId || "");
  if (!fileId) {
    const chatResponse = await fetchWithTimeout(
      `${telegramUrl(token, "getChat")}?chat_id=${encodeURIComponent(chatId)}`,
    );
    const chatPayload = await chatResponse.json();
    if (!chatResponse.ok || !chatPayload.ok) return "";
    fileId =
      chatPayload.result?.photo?.big_file_id ||
      chatPayload.result?.photo?.small_file_id ||
      "";
  }
  if (!fileId) return "";
  const fileResponse = await fetchWithTimeout(
    `${telegramUrl(token, "getFile")}?file_id=${encodeURIComponent(fileId)}`,
  );
  const filePayload = await fileResponse.json();
  if (!fileResponse.ok || !filePayload.ok) return "";
  return String(filePayload.result?.file_path || "");
}

export async function deleteTelegramMessage({
  token,
  chatId,
  messageId,
} = {}) {
  if (!String(token || "").trim()) throw new Error("أدخل توكن البوت أولًا");
  if (!chatId || !messageId) throw new Error("بيانات الرسالة غير مكتملة");
  const response = await fetchWithTimeout(telegramUrl(token, "deleteMessage"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: String(chatId),
      message_id: Number(messageId),
    }),
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return payload.result;
}

export async function cleanupTelegramFiles({
  token,
  chatId,
  history = [],
} = {}) {
  if (!String(token || "").trim()) throw new Error("أدخل توكن البوت أولًا");
  if (!chatId) throw new Error("أدخل معرف المحادثة أولًا");
  const response = await fetchWithTimeout(
    `${telegramUrl(token, "getUpdates")}?limit=100&allowed_updates=${encodeURIComponent(
      JSON.stringify(["message", "channel_post"]),
    )}`,
  );
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  const documents = parseTelegramDocuments(payload, chatId)
    .filter(isJsonDocument)
    .filter(isBackupDocument)
    .filter((item) => item.fromBot);
  const scopedHistory = (Array.isArray(history) ? history : []).filter(
    (entry) => String(entry?.chatId ?? entry?.chat_id ?? "") === String(chatId),
  );
  const all = mergeTelegramFileHistory([], [
    ...documents,
    ...scopedHistory,
  ]).filter(isBackupDocument);
  const latest = { database: null, stats: null };
  for (const document of documents) {
    const current = latest[document.kind];
    if (!current || Number(document.messageId) > Number(current.messageId))
      latest[document.kind] = {
        ...document,
        messageId: String(document.messageId),
      };
  }
  const liveKinds = new Set(documents.map((document) => document.kind));
  for (const document of all) {
    if (liveKinds.has(document.kind)) continue;
    const current = latest[document.kind];
    if (!current || Number(document.messageId) > Number(current.messageId))
      latest[document.kind] = document;
  }
  const keep = new Set(
    Object.values(latest)
      .filter(Boolean)
      .map((document) => String(document.messageId)),
  );
  let deleted = 0;
  let failed = 0;
  const remaining = [];
  for (const document of all) {
    if (keep.has(String(document.messageId))) {
      remaining.push(document);
      continue;
    }
    try {
      await deleteTelegramMessage({
        token,
        chatId,
        messageId: document.messageId,
      });
      deleted += 1;
    } catch (error) {
      failed += 1;
      remaining.push(document);
    }
  }
  return {
    deleted,
    failed,
    kept: latest,
    history: mergeTelegramFileHistory(remaining),
  };
}

const readTelegramFile = async (token, target) => {
  const infoResponse = await fetchWithTimeout(
    `${telegramUrl(token, "getFile")}?file_id=${encodeURIComponent(target.fileId)}`,
  );
  const info = await infoResponse.json();
  if (!infoResponse.ok || !info.ok)
    throw new Error(telegramErrorText(infoResponse.status, info));
  if (Number(info.result?.file_size || 0) > TELEGRAM_MAX_BACKUP_BYTES)
    throw new Error("النسخة الاحتياطية أكبر من الحد المسموح.");
  const path = String(info.result?.file_path || "");
  if (!path) throw new Error("تعذّر تجهيز الملف من تيليجرام.");
  const url = `https://api.telegram.org/file/bot${String(token).trim()}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  const response = await fetchWithTimeout(url, {}, LONG_TIMEOUT_MS);
  if (!response.ok) throw new Error("تعذّر تحميل الملف من تيليجرام.");
  const declared = Number(response.headers?.get?.("content-length") || 0);
  if (declared > TELEGRAM_MAX_BACKUP_BYTES)
    throw new Error("النسخة الاحتياطية أكبر من الحد المسموح.");
  const text = await response.text();
  if (text.length > TELEGRAM_MAX_BACKUP_BYTES)
    throw new Error("النسخة الاحتياطية أكبر من الحد المسموح.");
  return {
    text,
    name: target.fileName || path.split("/").pop() || "backup.json",
    fileId: target.fileId,
  };
};

const downloadTelegramDocument = async ({
  token,
  chatId,
  fileId,
  fileName,
  kind,
  parse,
} = {}) => {
  if (!String(token || "").trim()) throw new Error("أدخل توكن البوت أولًا");
  const attempt = async (target) => {
    const file = await readTelegramFile(token, target);
    return { ...parse(file), name: file.name, fileId: file.fileId };
  };
  if (fileId) return attempt({ fileId, fileName });
  const found = await findTelegramBackup({ token, chatId, kind });
  return attempt(found);
};

export async function downloadTelegramBackup({
  token,
  chatId,
  fileId,
  fileName,
} = {}) {
  return downloadTelegramDocument({
    token,
    chatId,
    fileId,
    fileName,
    kind: "database",
    parse: (file) => {
      let state;
      try {
        state = JSON.parse(file.text);
      } catch (error) {
        throw new Error(
          "الملف المرفوع في تيليجرام ليس نسخة احتياطية JSON صالحة.",
        );
      }
      if (!hasBackupData(state))
        throw new Error("الملف المرفوع في تيليجرام لا يحتوي بيانات دفتر الديون.");
      assertStateIntegrity(state);
      return { state };
    },
  });
}

export async function downloadTelegramStats({
  token,
  chatId,
  fileId,
  fileName,
} = {}) {
  return downloadTelegramDocument({
    token,
    chatId,
    fileId,
    fileName,
    kind: "stats",
    parse: (file) => {
      try {
        return { stats: parseStatsSnapshot(file.text) };
      } catch (error) {
        throw new Error("الملف المرفوع في تيليجرام لا يحتوي إحصائيات صالحة.");
      }
    },
  });
}
