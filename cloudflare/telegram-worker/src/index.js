import { COMMANDS, PRIVACY_URL } from "./config.js";
import { MINIAPP_HTML } from "./miniapp-page.js";
import { APP_VERSION } from "./version.js";
import {
  MiniAppAuthError,
  linkedDeviceForChat,
  validateTelegramInitData,
} from "./miniapp-auth.js";
import { buildMiniAppDataset } from "./miniapp-data.js";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const HTML_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "content-security-policy":
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://telegram.org; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self' https://telegram.org https://*.telegram.org https://web.telegram.org https://*.t.me",
};

const MAX_BACKUP_BYTES = 8 * 1024 * 1024;
const INSTALL_TTL_SECONDS = 365 * 24 * 60 * 60;
const MINIAPP_CACHE_SECONDS = 7 * 24 * 60 * 60;
const GITHUB_RELEASES_CACHE_SECONDS = 15 * 60;
const DEFAULT_GITHUB_REPO = "abdookrm/daftar-al-duyun";

class HttpError extends Error {
  constructor(message, status = 400, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const cors = (env) => ({
  "access-control-allow-origin": env.APP_ORIGIN || "*",
  "access-control-allow-headers":
    "authorization, content-type, x-telegram-init-data",
  "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
});

const json = (data, status = 200, env) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...cors(env) },
  });

const ok = (data, env) => json({ ok: true, ...data }, 200, env);
const fail = (message, status = 400, env, code = "") =>
  json({ ok: false, error: message, ...(code ? { code } : null) }, status, env);

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const randomCode = (length = 8) => {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join("");
};

const randomToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const sha256Hex = async (value) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(String(value || "")),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
};

const INSTALL_ENVIRONMENTS = new Set([
  "android",
  "ios",
  "web",
  "windows-setup",
  "windows-portable",
  "linux-flatpak",
  "linux-appimage",
  "linux-deb",
  "linux-rpm",
  "linux-other",
  "macos",
]);

const INSTALL_ENV_LABELS = {
  android: "Android",
  ios: "iOS",
  web: "Web",
  "windows-setup": "Windows (مثبّت)",
  "windows-portable": "Windows (محمول)",
  "linux-flatpak": "Linux (Flatpak)",
  "linux-appimage": "Linux (AppImage)",
  "linux-deb": "Linux (DEB)",
  "linux-rpm": "Linux (RPM)",
  "linux-other": "Linux (أخرى)",
  macos: "macOS",
};

const listKvKeys = async (env, prefix) => {
  const keys = [];
  let cursor;
  do {
    const options = { prefix, limit: 1000 };
    if (cursor) options.cursor = cursor;
    const page = await env.KV.list(options);
    for (const key of page.keys || []) keys.push(key.name);
    cursor = page.cursor;
  } while (cursor);
  return keys;
};

const mapLimit = async (items, limit, mapper) => {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await mapper(items[index], index);
      }
    },
  );
  await Promise.all(workers);
  return results;
};

const tg = async (env, method, payload) => {
  const response = await fetch(
    `https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`,
    {
      method: payload ? "POST" : "GET",
      headers: payload ? { "content-type": "application/json" } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
    },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok)
    throw new HttpError(
      data?.description || `Telegram HTTP ${response.status}`,
      502,
    );
  return data.result;
};

const reply = async (env, chatId, text, options = {}) => {
  try {
    await tg(env, "sendMessage", {
      chat_id: String(chatId),
      text,
      disable_web_page_preview: true,
      ...options,
    });
  } catch {
    // Linking must not fail just because Telegram could not deliver a notice.
  }
};

const replyDevLines = async (env, chatId, lines) => {
  const maxLength = 3900;
  const chunks = [];
  let current = "";
  for (const line of lines) {
    const next = current ? `${current}\n${line}` : line;
    if (next.length > maxLength && current) {
      chunks.push(current);
      current = line;
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);
  for (const chunk of chunks) await reply(env, chatId, chunk);
};

const editMessage = async (env, chatId, messageId, text) => {
  if (!messageId) return false;
  try {
    await tg(env, "editMessageText", {
      chat_id: String(chatId),
      message_id: Number(messageId),
      text,
      disable_web_page_preview: true,
      reply_markup: { inline_keyboard: [] },
    });
    return true;
  } catch {
    return false;
  }
};

const sendDocument = async (env, chatId, file, fileName, caption) => {
  const form = new FormData();
  form.append("chat_id", String(chatId));
  if (caption) form.append("caption", caption);
  form.append("document", file, fileName);
  const response = await fetch(
    `https://api.telegram.org/bot${env.BOT_TOKEN}/sendDocument`,
    { method: "POST", body: form },
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok)
    throw new HttpError(
      data?.description || `Telegram HTTP ${response.status}`,
      502,
    );
  return data.result;
};

const chatTitle = (message) =>
  message.chat.title ||
  [message.from?.first_name, message.from?.last_name]
    .filter(Boolean)
    .join(" ") ||
  message.chat.username ||
  String(message.chat.id);

const base64FromBytes = (bytes) => {
  let binary = "";
  const chunk = 0x2000;
  for (let index = 0; index < bytes.length; index += chunk)
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  return btoa(binary);
};

const userProfile = async (env, message) => {
  const user = message.from || {};
  const profile = {
    userId: String(user.id || message.chat.id),
    firstName: String(user.first_name || ""),
    lastName: String(user.last_name || ""),
    username: String(user.username || ""),
    avatar: "",
  };
  try {
    const photos = await tg(env, "getUserProfilePhotos", {
      user_id: Number(profile.userId),
      limit: 1,
    });
    const sizes = photos?.photos?.[0] || [];
    const fileId = sizes[sizes.length - 1]?.file_id;
    if (!fileId) return profile;
    const file = await tg(env, "getFile", { file_id: fileId });
    if (!file?.file_path) return profile;
    const response = await fetch(
      `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.file_path}`,
    );
    if (!response.ok) return profile;
    const bytes = new Uint8Array(await response.arrayBuffer());
    const type = String(
      response.headers.get("content-type") || "image/jpeg",
    ).split(";")[0];
    profile.avatar = `data:${type};base64,${base64FromBytes(bytes)}`;
  } catch (error) {}
  return profile;
};

const isStatsFile = (name) => /(^|[-_])stats([-_.]|$)/i.test(name);
const isDatabaseFile = (name) =>
  /^daftar-al-duyun-(db-)?\d{4}-\d{2}-\d{2}\.json$/i.test(name);

const messageKind = (message) => {
  const name = String(message.document?.file_name || "");
  if (isStatsFile(name)) return "stats";
  if (isDatabaseFile(name)) return "database";
  return "";
};

const statsText = (stats) => {
  const totals = stats?.totals || {};
  const counts = stats?.counts || {};
  const currency = String(stats?.currency || "");
  const amount = (value) =>
    `${Number(value || 0).toLocaleString("en-US", {
      maximumFractionDigits: 2,
    })}${currency ? ` ${currency}` : ""}`;
  return [
    "📊 إحصائيات دفتر الديون",
    "",
    `الرصيد الصافي: ${amount(totals.net)}`,
    `المتبقي لي: ${amount(totals.owedToMe)}`,
    `المتبقي عليّ: ${amount(totals.owedByMe)}`,
    "",
    `الزبائن: ${Number(counts.contacts || 0)}`,
    `الديون: ${Number(counts.debts || 0)} · الدفعات: ${Number(counts.payments || 0)}`,
    `ديون مفتوحة: ${Number(counts.openDebts || 0)} · متأخرة: ${Number(counts.overdueDebts || 0)}`,
    stats?.generatedAt
      ? `آخر تحديث: ${new Date(stats.generatedAt).toLocaleString("ar-EG")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const linkedChat = async (env, chatId) => {
  const id = String(chatId);
  const prefix = `chat:${id}:`;
  const page = await env.KV.list({ prefix, limit: 1000 });
  for (const key of page.keys) {
    const token = key.name.slice(prefix.length);
    if (!token) continue;
    const raw = await env.KV.get(`device:${token}`);
    if (!raw) {
      await env.KV.delete(key.name);
      continue;
    }
    let device;
    try {
      device = JSON.parse(raw);
    } catch (error) {
      continue;
    }
    if (String(device.chatId) !== id) continue;
    if (device.expiresAt && Number(device.expiresAt) < Date.now()) {
      await env.KV.delete(`device:${token}`);
      await env.KV.delete(key.name);
      continue;
    }
    return true;
  }
  const devices = await env.KV.list({ prefix: "device:", limit: 1000 });
  for (const key of devices.keys) {
    const raw = await env.KV.get(key.name);
    if (!raw) continue;
    let device;
    try {
      device = JSON.parse(raw);
    } catch (error) {
      continue;
    }
    if (String(device.chatId) !== id) continue;
    if (device.expiresAt && Number(device.expiresAt) < Date.now()) {
      await env.KV.delete(key.name);
      continue;
    }
    await env.KV.put(`chat:${id}:${key.name.slice("device:".length)}`, "1");
    return true;
  }
  return false;
};

const entryTimestamp = (entry) => {
  const numeric = Number(entry?.date);
  if (Number.isFinite(numeric) && numeric > 0)
    return numeric < 1e12 ? numeric * 1000 : numeric;
  const parsed = new Date(String(entry?.date || "")).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

const latestEntry = async (env, chatId, kind) => {
  const prefix = `msg:${String(chatId)}:`;
  const entries = [];
  let cursor;
  do {
    const options = { prefix, limit: 1000 };
    if (cursor) options.cursor = cursor;
    const page = await env.KV.list(options);
    for (const key of page.keys) {
      const raw = await env.KV.get(key.name);
      if (!raw) continue;
      try {
        const entry = JSON.parse(raw);
        if (entry?.kind === kind && entry.fileId) entries.push(entry);
      } catch (error) {}
    }
    cursor = page.cursor;
  } while (cursor);
  return entries.sort(
    (left, right) =>
      entryTimestamp(right) - entryTimestamp(left) ||
      Number(right.messageId || 0) - Number(left.messageId || 0),
  )[0];
};

const entryAgeDays = (entry) => {
  const timestamp = entryTimestamp(entry);
  return timestamp
    ? Math.max(0, Math.floor((Date.now() - timestamp) / 86400000))
    : null;
};

const entryDateText = (entry) => {
  const timestamp = entryTimestamp(entry);
  return timestamp ? new Date(timestamp).toLocaleString("ar-EG") : "بدون تاريخ";
};

const unlinkChat = async (env, chatId) => {
  const id = String(chatId);
  let deleted = 0;
  const page = await env.KV.list({ prefix: `chat:${id}:`, limit: 1000 });
  for (const key of page.keys) {
    const token = key.name.slice(`chat:${id}:`.length);
    await env.KV.delete(key.name);
    if (token) await env.KV.delete(`device:${token}`);
    deleted += 1;
  }
  const devices = await env.KV.list({ prefix: "device:", limit: 1000 });
  for (const key of devices.keys) {
    const raw = await env.KV.get(key.name);
    if (!raw) continue;
    try {
      const device = JSON.parse(raw);
      if (String(device.chatId) !== id) continue;
      await env.KV.delete(key.name);
      deleted += 1;
    } catch (error) {}
  }
  return deleted;
};

const answerCallbackQuery = async (env, id, text) => {
  try {
    await tg(env, "answerCallbackQuery", {
      callback_query_id: id,
      text,
    });
  } catch (error) {}
};

const sendStats = async (env, chatId) => {
  const latest = await latestEntry(env, chatId, "stats");
  if (!latest) {
    await reply(
      env,
      chatId,
      "لا توجد إحصائيات مرفوعة بعد. من التطبيق اضغط «نسخ الإحصائيات» ثم أرسل /stats مرة أخرى.",
    );
    return;
  }
  const file = await tg(env, "getFile", { file_id: latest.fileId });
  const response = await fetch(
    `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.file_path}`,
  );
  if (!response.ok) throw new HttpError("تعذّر تنزيل ملف الإحصائيات.", 502);
  const stats = await response.json();
  await reply(env, chatId, statsText(stats));
};

const handleStatsCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await linkedChat(env, chatId))) {
    await reply(
      env,
      chatId,
      "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا بكود الربط من التطبيق.",
    );
    return;
  }
  try {
    await sendStats(env, chatId);
  } catch (error) {
    await reply(
      env,
      chatId,
      "تعذّر عرض الإحصائيات الآن. تأكد من رفع الإحصائيات من التطبيق ثم أعد المحاولة.",
    );
  }
};

const sendMiniAppButton = async (env, chatId, origin, text) => {
  await tg(env, "sendMessage", {
    chat_id: String(chatId),
    text,
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: "📊 فتح لوحة الإحصائيات",
            web_app: { url: `${origin}/app` },
          },
        ],
      ],
    },
  });
};

const handleAppCommand = async (env, message, origin) => {
  const chatId = String(message.chat.id);
  if (!(await linkedChat(env, chatId))) {
    await reply(
      env,
      chatId,
      "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا بكود الربط من التطبيق.",
    );
    return;
  }
  try {
    await sendMiniAppButton(
      env,
      chatId,
      origin,
      "📊 لوحة الإحصائيات التفصيلية\n\nتظهر هنا بيانات دفتر الديون المرتبط بهذه المحادثة فقط، للقراءة.",
    );
  } catch (error) {
    await reply(env, chatId, "تعذّر فتح اللوحة الآن. أعد المحاولة بعد قليل.");
  }
};

const latestDatabaseBackup = (env, chatId) =>
  latestEntry(env, chatId, "database");

const handleStatusCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await linkedChat(env, chatId))) {
    await reply(
      env,
      chatId,
      "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا بكود الربط من التطبيق.",
    );
    return;
  }
  const database = await latestDatabaseBackup(env, chatId);
  const stats = await latestEntry(env, chatId, "stats");
  const age = database ? entryAgeDays(database) : null;
  const lines = [
    "📋 حالة دفتر الديون",
    "",
    "الربط: ✅ هذه المحادثة مرتبطة",
    database
      ? `آخر قاعدة بيانات: ${database.fileName || "نسخة"} · ${entryDateText(database)}${age == null ? "" : ` (منذ ${age} يوم)`}`
      : "آخر قاعدة بيانات: لا توجد نسخة مرفوعة",
    stats
      ? `آخر إحصائيات: ${stats.fileName || "ملف"} · ${entryDateText(stats)}`
      : "آخر إحصائيات: لا توجد نسخة مرفوعة",
    "",
    !database
      ? "⚠️ لا توجد نسخة قاعدة بيانات مرفوعة. ارفع نسخة من التطبيق."
      : age != null && age > 7
        ? "⚠️ النسخة أقدم من 7 أيام. ارفع نسخة جديدة من التطبيق."
        : "✅ النسخة حديثة.",
    "",
    "الأوامر: /app /backup /stats /help",
  ];
  await reply(env, chatId, lines.join("\n"));
};

const handleSettingsCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await linkedChat(env, chatId))) {
    await reply(
      env,
      chatId,
      "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا بكود الربط من التطبيق.",
    );
    return;
  }
  const database = await latestDatabaseBackup(env, chatId);
  const stats = await latestEntry(env, chatId, "stats");
  await reply(
    env,
    chatId,
    [
      "⚙️ إعدادات الربط",
      "",
      "الحالة: ✅ مرتبطة بهذه المحادثة الخاصة",
      `لوحة الإحصائيات: /app`,
      `حالة النسخة: /status`,
      `تعليمات النسخ: /backup`,
      `الخصوصية: /privacy`,
      `فك الربط: /unlink`,
      "",
      database
        ? `آخر قاعدة بيانات: ${database.fileName || "نسخة"}`
        : "آخر قاعدة بيانات: لا توجد نسخة مرفوعة",
      stats
        ? `آخر إحصائيات: ${stats.fileName || "ملف"}`
        : "آخر إحصائيات: لا توجد نسخة مرفوعة",
    ].join("\n"),
  );
};

const devUserIds = (env) =>
  String(env.DEV_TELEGRAM_USER_ID || "")
    .split(/[,\s]+/)
    .map((value) => value.trim())
    .filter(Boolean);

const devDate = (value) => {
  const time = Number(value);
  if (!Number.isFinite(time) || time <= 0) return "—";
  return new Date(time).toISOString().slice(0, 10);
};

const collectInstallStats = async (env) => {
  const installKeys = await listKvKeys(env, "install:");
  const activeKeys = await listKvKeys(env, "active:");
  const activeSet = new Set(activeKeys);
  const installed = {};
  const active = {};
  const versions = new Map();
  const platforms = new Map();

  for (const key of installKeys) {
    const environment = key.split(":")[1] || "unknown";
    installed[environment] = (installed[environment] || 0) + 1;
  }
  for (const key of activeKeys) {
    const environment = key.split(":")[1] || "unknown";
    active[environment] = (active[environment] || 0) + 1;
  }

  const records = await mapLimit(installKeys, 25, async (key) => {
    let record = null;
    try {
      const value = await env.KV.get(key);
      record = value ? JSON.parse(value) : null;
    } catch (error) {}
    return { key, record };
  });

  for (const { key, record } of records) {
    if (!record || typeof record !== "object") continue;
    const parts = key.split(":");
    const environment = parts[1] || "unknown";
    const installId = parts.slice(2).join(":");
    const isActive = activeSet.has(`active:${environment}:${installId}`);
    const lastSeen = Number(record.lastSeen) || 0;
    const version = String(record.version || "غير معروف").slice(0, 32);
    const versionEntry = versions.get(version) || {
      version,
      installs: 0,
      active: 0,
      lastSeen: 0,
    };
    versionEntry.installs += 1;
    if (isActive) versionEntry.active += 1;
    versionEntry.lastSeen = Math.max(versionEntry.lastSeen, lastSeen);
    versions.set(version, versionEntry);

    const platform = `${record.platform || "unknown"}/${record.arch || "unknown"}`.slice(
      0,
      48,
    );
    const platformEntry = platforms.get(platform) || {
      platform,
      installs: 0,
      active: 0,
      lastSeen: 0,
    };
    platformEntry.installs += 1;
    if (isActive) platformEntry.active += 1;
    platformEntry.lastSeen = Math.max(platformEntry.lastSeen, lastSeen);
    platforms.set(platform, platformEntry);
  }

  const environments = [
    ...new Set([...Object.keys(installed), ...Object.keys(active)]),
  ].sort(
    (left, right) =>
      (installed[right] || 0) - (installed[left] || 0) ||
      left.localeCompare(right),
  );
  return {
    totalInstalls: installKeys.length,
    totalActive: activeKeys.length,
    environments: environments.map((environment) => ({
      environment,
      label: INSTALL_ENV_LABELS[environment] || environment,
      installs: installed[environment] || 0,
      active: active[environment] || 0,
    })),
    versions: [...versions.values()].sort(
      (left, right) =>
        right.installs - left.installs ||
        right.lastSeen - left.lastSeen ||
        left.version.localeCompare(right.version),
    ),
    platforms: [...platforms.values()].sort(
      (left, right) =>
        right.installs - left.installs ||
        right.lastSeen - left.lastSeen ||
        left.platform.localeCompare(right.platform),
    ),
  };
};

const fetchGithubReleaseDownloads = async (env) => {
  const repo = String(env.GITHUB_REPO || DEFAULT_GITHUB_REPO)
    .trim()
    .replace(/^\/+|\/+$/g, "");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo))
    throw new Error("invalid GitHub repository");

  const cacheKey = `dev:github:${repo}`;
  const cached = await env.KV.get(cacheKey);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.releases))
        return { ...parsed, cached: true };
    } catch (error) {}
  }

  const headers = {
    accept: "application/vnd.github+json",
    "user-agent": "daftar-al-duyun-worker",
  };
  if (env.GITHUB_TOKEN) headers.authorization = `Bearer ${env.GITHUB_TOKEN}`;

  const response = await fetch(
    `https://api.github.com/repos/${repo}/releases?per_page=10`,
    { headers },
  );
  if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
  const data = await response.json().catch(() => []);
  const releases = (Array.isArray(data) ? data : [])
    .filter((release) => release && !release.draft)
    .slice(0, 5)
    .map((release) => {
      const assets = (Array.isArray(release.assets) ? release.assets : [])
        .map((asset) => ({
          name: String(asset?.name || "ملف").slice(0, 48),
          downloads: Number(asset?.download_count) || 0,
        }))
        .sort((left, right) => right.downloads - left.downloads);
      return {
        tag: String(release.tag_name || release.name || "—").slice(0, 40),
        prerelease: Boolean(release.prerelease),
        publishedAt: release.published_at || release.created_at || "",
        downloads: assets.reduce((sum, asset) => sum + asset.downloads, 0),
        assets: assets.slice(0, 3),
        assetCount: assets.length,
      };
    });

  const payload = { repo, fetchedAt: Date.now(), releases };
  await env.KV.put(cacheKey, JSON.stringify(payload), {
    expirationTtl: GITHUB_RELEASES_CACHE_SECONDS,
  });
  return payload;
};

const handleDevCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  const senderId = String(message.from?.id || "");
  const isDeveloperPrivateChat =
    message.chat?.type === "private" &&
    chatId === senderId &&
    devUserIds(env).includes(senderId);
  if (!isDeveloperPrivateChat) {
    await reply(env, chatId, "الأمر غير متاح.");
    return;
  }

  const [stats, downloads] = await Promise.all([
    collectInstallStats(env),
    fetchGithubReleaseDownloads(env).catch(() => null),
  ]);
  const lines = [
    "🛠 إحصائيات التطبيق",
    "",
    "📥 التثبيتات (من التطبيق)",
    `إجمالي التثبيتات: ${stats.totalInstalls}`,
    `المستخدمون النشطون (30 يومًا): ${stats.totalActive}`,
    "",
    "حسب البيئة:",
    ...(stats.environments.length
      ? stats.environments.map(
          (item) =>
            `• ${item.label}: ${item.installs} تثبيت · ${item.active} نشط`,
        )
      : ["• لا توجد بيانات بعد."]),
  ];

  if (stats.versions.length) {
    lines.push("", "حسب الإصدار:");
    for (const item of stats.versions.slice(0, 8)) {
      lines.push(
        `• ${item.version}: ${item.installs} تثبيت · ${item.active} نشط · آخر نشاط ${devDate(item.lastSeen)}`,
      );
    }
    if (stats.versions.length > 8)
      lines.push(`• ... و${stats.versions.length - 8} إصدارًا آخر`);
  }

  if (stats.platforms.length) {
    lines.push("", "حسب المنصة/المعمارية:");
    for (const item of stats.platforms.slice(0, 8)) {
      lines.push(
        `• ${item.platform}: ${item.installs} تثبيت · ${item.active} نشط`,
      );
    }
    if (stats.platforms.length > 8)
      lines.push(`• ... و${stats.platforms.length - 8} أخرى`);
  }

  lines.push("", "⬇️ تنزيلات GitHub (آخر 5 إصدارات)");
  if (!downloads) {
    lines.push("• تعذر جلب بيانات التنزيلات الآن.");
  } else if (!downloads.releases.length) {
    lines.push("• لا توجد إصدارات منشورة.");
  } else {
    const totalDownloads = downloads.releases.reduce(
      (sum, release) => sum + release.downloads,
      0,
    );
    lines.push(`الإجمالي: ${totalDownloads} تنزيل`);
    for (const release of downloads.releases) {
      lines.push(
        `• ${release.tag}${release.prerelease ? " (تجريبي)" : ""}: ${release.downloads} تنزيل`,
      );
      for (const asset of release.assets) {
        lines.push(`  - ${asset.name}: ${asset.downloads}`);
      }
      if (release.assetCount > release.assets.length)
        lines.push(
          `  - ... و${release.assetCount - release.assets.length} ملفًا آخر`,
        );
    }
    lines.push(`آخر تحديث للتنزيلات: ${devDate(downloads.fetchedAt)}`);
  }

  lines.push("", `إصدار Worker: ${APP_VERSION}`);
  await replyDevLines(env, chatId, lines);
};

const handleBackupCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await linkedChat(env, chatId))) {
    await reply(
      env,
      chatId,
      "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا من التطبيق.",
    );
    return;
  }
  await reply(
    env,
    chatId,
    "💾 رفع نسخة احتياطية\n\n1. افتح دفتر الديون.\n2. الإعدادات → النسخ الاحتياطي والمزامنة.\n3. اختر «نسخ قاعدة البيانات».\n\nتُحفظ النسخة في هذه المحادثة الخاصة فقط، ويستخدمها الميني أب بعد ذلك.",
  );
};

const handlePrivacyCommand = async (env, message) => {
  await reply(
    env,
    String(message.chat.id),
    `🔐 سياسة الخصوصية\n\n${PRIVACY_URL}`,
  );
};

const handleUnlinkCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await linkedChat(env, chatId))) {
    await reply(env, chatId, "هذه المحادثة غير مرتبطة أصلًا.");
    return;
  }
  await reply(
    env,
    chatId,
    "⚠️ فك الربط سيوقف النسخ والمزامنة لهذه المحادثة، لكنه لن يحذف الملفات الموجودة في تيليجرام.\n\nهل تريد المتابعة؟",
    {
      reply_markup: {
        inline_keyboard: [
          [
            { text: "نعم، فك الربط", callback_data: "unlink:confirm" },
            { text: "إلغاء", callback_data: "unlink:cancel" },
          ],
        ],
      },
    },
  );
};

const handleLinkDecision = async (env, callback, action, code) => {
  const chatId = String(callback?.message?.chat?.id || callback?.from?.id || "");
  const fromId = String(callback?.from?.id || "");
  const messageId = callback?.message?.message_id;
  const raw = await env.KV.get(`link:${code}`);
  if (!raw) {
    await answerCallbackQuery(env, callback.id, "انتهت صلاحية طلب الربط");
    await editMessage(env, chatId, messageId, "⌛ انتهت صلاحية طلب الربط. أنشئ كودًا جديدًا من التطبيق.");
    return;
  }
  const link = JSON.parse(raw);
  const pending = link.pending;
  if (!pending) {
    await answerCallbackQuery(
      env,
      callback.id,
      link.chatId ? "هذا الكود مرتبط بالفعل" : "لا يوجد طلب ربط معلّق",
    );
    return;
  }
  if (String(pending.chatId) !== chatId || (fromId && fromId !== chatId)) {
    await answerCallbackQuery(env, callback.id, "هذا الطلب ليس لهذه المحادثة");
    return;
  }
  if (action === "reject") {
    const rejectedLink = {
      ...link,
      rejected: true,
      rejectedAt: Date.now(),
      rejectedBy: chatId,
    };
    delete rejectedLink.pending;
    await env.KV.put(`link:${code}`, JSON.stringify(rejectedLink), {
      expirationTtl: 600,
    });
    await answerCallbackQuery(env, callback.id, "تم رفض الربط");
    const text = "❌ تم رفض ربط دفتر الديون بهذه المحادثة. لم يتم حفظ أي جلسة.";
    const edited = await editMessage(env, chatId, messageId, text);
    if (!edited) await reply(env, chatId, text);
    return;
  }
  const profile = pending.profile || {};
  const nextLink = {
    ...link,
    chatId: String(pending.chatId),
    title: pending.title || "",
    username: pending.username || "",
    ...profile,
    at: Date.now(),
    approvedAt: Date.now(),
    approvedBy: chatId,
  };
  delete nextLink.pending;
  await env.KV.put(`link:${code}`, JSON.stringify(nextLink), {
    expirationTtl: 600,
  });
  await answerCallbackQuery(env, callback.id, "تم تأكيد الربط");
  const text =
    "✅ تم تأكيد ربط دفتر الديون بهذه المحادثة.\n\nارجع إلى التطبيق وراجع اسم الحساب ثم اضغط «ربط الحساب» لإكمال الربط.";
  const edited = await editMessage(env, chatId, messageId, text);
  if (!edited) await reply(env, chatId, text);
};

const handleCallbackQuery = async (env, callback) => {
  const chatId = String(callback?.message?.chat?.id || callback?.from?.id || "");
  const data = String(callback?.data || "");
  if (!chatId) return;
  const linkDecision = data.match(/^link:(approve|reject):([A-Z0-9]{4,16})$/);
  if (linkDecision) {
    await handleLinkDecision(env, callback, linkDecision[1], linkDecision[2]);
    return;
  }
  if (data === "unlink:confirm") {
    const deleted = await unlinkChat(env, chatId);
    await answerCallbackQuery(env, callback.id, "تم فك الربط");
    await reply(
      env,
      chatId,
      deleted
        ? "✅ تم فك ربط هذه المحادثة. يمكنك ربطها مرة أخرى من التطبيق عند الحاجة."
        : "لا توجد جلسات مرتبطة بهذه المحادثة.",
    );
    return;
  }
  if (data === "unlink:cancel") {
    await answerCallbackQuery(env, callback.id, "تم الإلغاء");
    await reply(env, chatId, "تم إلغاء فك الربط.");
  }
};

const downloadTelegramFileText = async (env, fileId) => {
  const file = await tg(env, "getFile", { file_id: fileId });
  if (!file?.file_path)
    throw new HttpError("تعذّر العثور على ملف النسخة الاحتياطية.", 404);
  if (Number(file.file_size || 0) > MAX_BACKUP_BYTES)
    throw new HttpError(
      "النسخة الاحتياطية أكبر من الحد المسموح لعرضها في اللوحة.",
      413,
    );
  const response = await fetch(
    `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.file_path}`,
  );
  if (!response.ok)
    throw new HttpError("تعذّر تنزيل النسخة الاحتياطية من تيليجرام.", 502);
  const length = Number(response.headers.get("content-length") || 0);
  if (length > MAX_BACKUP_BYTES)
    throw new HttpError(
      "النسخة الاحتياطية أكبر من الحد المسموح لعرضها في اللوحة.",
      413,
    );
  const text = await response.text();
  if (text.length > MAX_BACKUP_BYTES)
    throw new HttpError(
      "النسخة الاحتياطية أكبر من الحد المسموح لعرضها في اللوحة.",
      413,
    );
  return text;
};

const loadMiniAppDataset = async (env, chatId) => {
  const latest = await latestDatabaseBackup(env, chatId);
  if (!latest)
    throw new HttpError(
      "لا توجد نسخة قاعدة بيانات مرفوعة بعد. ارفع نسخة من التطبيق ثم أعد فتح اللوحة.",
      404,
      "no_backup",
    );
  const cacheKey = `miniapp:${String(chatId)}:${String(latest.messageId)}`;
  const cached = await env.KV.get(cacheKey);
  if (cached) {
    try {
      const data = JSON.parse(cached);
      if (data?.format === "daftar-al-duyun-miniapp") return data;
    } catch (error) {}
  }

  const text = await downloadTelegramFileText(env, latest.fileId);
  let state;
  try {
    state = JSON.parse(text);
  } catch (error) {
    throw new HttpError("النسخة الاحتياطية في تيليجرام ليست JSON صالحًا.", 422);
  }
  let data;
  try {
    data = buildMiniAppDataset(state, {
      source: {
        messageId: latest.messageId,
        fileName: latest.fileName,
        date: latest.date,
      },
    });
  } catch (error) {
    throw new HttpError(
      error?.message || "تعذّر تحليل بيانات النسخة الاحتياطية.",
      422,
    );
  }
  try {
    await env.KV.put(cacheKey, JSON.stringify(data), {
      expirationTtl: MINIAPP_CACHE_SECONDS,
    });
  } catch (error) {}
  return data;
};

const miniAppViewer = async (request, env) => {
  const initData = request.headers.get("x-telegram-init-data") || "";
  let auth;
  try {
    auth = await validateTelegramInitData(initData, env.BOT_TOKEN);
  } catch (error) {
    if (error instanceof MiniAppAuthError)
      throw new HttpError(error.message, error.status, error.code);
    throw error;
  }
  const linked = await linkedDeviceForChat(env, auth.userId);
  if (!linked)
    throw new HttpError(
      "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا من التطبيق.",
      403,
      "not_linked",
    );
  return { auth, device: linked.device };
};

const handleMiniAppSummary = async (request, env) => {
  const viewer = await miniAppViewer(request, env);
  const data = await loadMiniAppDataset(env, viewer.auth.userId);
  return ok(
    {
      viewer: {
        name:
          [viewer.auth.user.firstName, viewer.auth.user.lastName]
            .filter(Boolean)
            .join(" ") ||
          viewer.auth.user.username ||
          viewer.auth.userId,
        userId: viewer.auth.userId,
        languageCode: viewer.auth.user.languageCode,
      },
      data,
    },
    env,
  );
};

const storeMessage = async (env, chatId, message, kind, caption) => {
  const document = message.document || {};
  const messageId = String(message.message_id || "");
  if (!messageId || !document.file_id) return null;
  const entry = {
    messageId,
    chatId: String(chatId),
    kind: kind || "database",
    fileId: document.file_id,
    fileName: document.file_name || "",
    date: String(message.date || Math.floor(Date.now() / 1000)),
    caption: caption || message.caption || "",
  };
  await env.KV.put(`msg:${entry.chatId}:${entry.messageId}`, JSON.stringify(entry));
  return entry;
};

const deviceFromRequest = async (request, env) => {
  const header = request.headers.get("authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1] || "";
  if (!token) throw new HttpError("مطلوب ربط الحساب أولًا.", 401);
  const raw = await env.KV.get(`device:${token}`);
  if (!raw) throw new HttpError("جلسة الربط غير صالحة. أعد الربط.", 401);
  const device = JSON.parse(raw);
  if (device.expiresAt && Number(device.expiresAt) < Date.now()) {
    await env.KV.delete(`device:${token}`);
    if (device.chatId) await env.KV.delete(`chat:${device.chatId}:${token}`);
    throw new HttpError("انتهت صلاحية جلسة الربط. أعد الربط.", 401);
  }
  return { token, ...device };
};

const handleWebhook = async (request, env) => {
  const secret = request.headers.get("x-telegram-bot-api-secret-token");
  if (!env.TELEGRAM_WEBHOOK_SECRET || secret !== env.TELEGRAM_WEBHOOK_SECRET)
    return new Response("forbidden", { status: 403 });
  const update = await request.json().catch(() => null);
  const callback = update?.callback_query;
  if (callback?.message?.chat?.type === "private") {
    await handleCallbackQuery(env, callback);
    return new Response("ok");
  }
  const message = update?.message || update?.channel_post;
  if (!message?.chat || message.chat.type !== "private")
    return new Response("ok");
  const text = String(message.text || "");
  const start = text.match(
    /^\/start(?:@[A-Za-z0-9_]+)?(?:\s+([A-Za-z0-9]+))?\s*$/i,
  );
  if (start) {
    const code = String(start[1] || "").toUpperCase();
    if (!code) {
      await reply(
        env,
        message.chat.id,
        "أرسل كود الربط الظاهر في تطبيق دفتر الديون بهذه الصيغة:\n/start ABC12345",
      );
    } else {
      const raw = await env.KV.get(`link:${code}`);
      if (!raw) {
        await reply(
          env,
          message.chat.id,
          "❌ كود الربط غير صالح أو منتهي. أنشئ كودًا جديدًا من التطبيق ثم أرسله.",
        );
      } else {
        const link = JSON.parse(raw);
        const chatId = String(message.chat.id);
        if (link.rejected) {
          await reply(
            env,
            chatId,
            "❌ تم رفض كود الربط هذا مسبقًا. أنشئ كودًا جديدًا من التطبيق.",
          );
        } else if (link.chatId) {
          await reply(
            env,
            chatId,
            String(link.chatId) === chatId
              ? "ℹ️ هذه المحادثة مرتبطة بالفعل بتطبيق دفتر الديون."
              : "❌ هذا الكود مستخدم بالفعل في محادثة أخرى. أنشئ كودًا جديدًا من التطبيق.",
          );
        } else if (link.pending && String(link.pending.chatId) !== chatId) {
          await reply(
            env,
            chatId,
            "⚠️ هذا الكود قيد تأكيد الربط من محادثة أخرى. انتظر انتهاء الطلب أو أنشئ كودًا جديدًا.",
          );
        } else {
          const profile = await userProfile(env, message);
          const pending = {
            chatId,
            title: chatTitle(message),
            username: message.from?.username || "",
            profile,
            at: Date.now(),
          };
          await env.KV.put(
            `link:${code}`,
            JSON.stringify({ ...link, pending }),
            { expirationTtl: 600 },
          );
          const account = pending.username
            ? `@${pending.username}`
            : pending.title || chatId;
          await reply(
            env,
            chatId,
            [
              "🔐 طلب ربط دفتر الديون",
              "",
              `الكود: ${code}`,
              `الحساب: ${account}`,
              "",
              "هل توافق على ربط هذه المحادثة الخاصة بتطبيق دفتر الديون؟",
              "لن يكتمل الربط قبل ضغط «موافقة».",
              "",
              "إذا لم تطلب هذا الربط، اضغط «رفض».",
            ].join("\n"),
            {
              reply_markup: {
                inline_keyboard: [
                  [
                    {
                      text: "✅ موافقة على الربط",
                      callback_data: `link:approve:${code}`,
                    },
                    {
                      text: "❌ رفض",
                      callback_data: `link:reject:${code}`,
                    },
                  ],
                ],
              },
            },
          );
        }
      }
    }
  }
  const command = text.match(
    /^\/(stats|help|app|status|settings|backup|privacy|unlink|dev)(?:@[A-Za-z0-9_]+)?\s*$/i,
  )?.[1]?.toLowerCase();
  if (command === "stats") await handleStatsCommand(env, message);
  if (command === "app")
    await handleAppCommand(env, message, new URL(request.url).origin);
  if (command === "status") await handleStatusCommand(env, message);
  if (command === "settings") await handleSettingsCommand(env, message);
  if (command === "backup") await handleBackupCommand(env, message);
  if (command === "privacy") await handlePrivacyCommand(env, message);
  if (command === "unlink") await handleUnlinkCommand(env, message);
  if (command === "dev") await handleDevCommand(env, message);
  if (command === "help")
    await reply(
      env,
      message.chat.id,
      "الأوامر المتاحة:\n/start CODE — ربط المحادثة\n/app — لوحة الإحصائيات التفصيلية\n/stats — ملخص سريع للإحصائيات\n/status — حالة الربط وآخر نسخة\n/settings — إعدادات الربط الحالية\n/backup — تعليمات النسخ الاحتياطي\n/privacy — سياسة الخصوصية\n/unlink — فك ربط المحادثة\n/help — هذه القائمة",
    );
  const kind = messageKind(message);
  if (kind)
    await storeMessage(
      env,
      String(message.chat.id),
      message,
      kind,
      message.caption || "",
    );
  return new Response("ok");
};

const linkStart = async (request, env) => {
  const username = String(env.BOT_USERNAME || "").replace(/^@+/, "");
  if (!username) throw new HttpError("BOT_USERNAME غير مضبوط.", 500);
  const body = await request.json().catch(() => null);
  const clientSecret = String(body?.clientSecret || "").trim();
  if (clientSecret && !/^[A-Za-z0-9_-]{16,128}$/.test(clientSecret))
    throw new HttpError("سر العميل غير صالح.", 400, "invalid_secret");
  const code = randomCode(8);
  const record = { createdAt: Date.now() };
  if (clientSecret) record.clientSecretHash = await sha256Hex(clientSecret);
  await env.KV.put(`link:${code}`, JSON.stringify(record), {
    expirationTtl: 600,
  });
  return ok(
    {
      code,
      url: `https://t.me/${username}?start=${code}`,
      appUrl: `https://t.me/${username}?startapp=${code}`,
      expiresIn: 600,
    },
    env,
  );
};

const linkMiniApp = async (request, env) => {
  const body = await request.json().catch(() => null);
  const code = String(body?.code || "")
    .trim()
    .toUpperCase();
  if (!code) throw new HttpError("أدخل كود الربط.", 400);
  if (body?.confirmed !== true)
    throw new HttpError(
      "مطلوب تأكيد الربط من المستخدم قبل المتابعة.",
      400,
      "confirmation_required",
    );
  const initData = request.headers.get("x-telegram-init-data") || "";
  let auth;
  try {
    auth = await validateTelegramInitData(initData, env.BOT_TOKEN);
  } catch (error) {
    if (error instanceof MiniAppAuthError)
      throw new HttpError(error.message, error.status, error.code);
    throw error;
  }
  const raw = await env.KV.get(`link:${code}`);
  if (!raw)
    throw new HttpError(
      "كود الربط غير صالح أو منتهي. أنشئ كودًا جديدًا من التطبيق.",
      404,
      "invalid_code",
    );
  const link = JSON.parse(raw);
  if (link.rejected)
    throw new HttpError("تم رفض كود الربط هذا مسبقًا.", 409, "rejected");
  if (link.chatId && String(link.chatId) !== String(auth.userId))
    throw new HttpError("كود الربط مرتبط بمحادثة أخرى.", 409, "code_used");
  if (
    link.pending &&
    String(link.pending.chatId) !== String(auth.userId)
  )
    throw new HttpError(
      "هذا الكود قيد تأكيد الربط من محادثة أخرى.",
      409,
      "pending_other",
    );
  const profile = await userProfile(env, {
    chat: { id: auth.userId },
    from: {
      id: auth.userId,
      first_name: auth.user.firstName,
      last_name: auth.user.lastName,
      username: auth.user.username,
    },
  });
  const nextLink = {
    ...link,
    chatId: String(auth.userId),
    title:
      [auth.user.firstName, auth.user.lastName].filter(Boolean).join(" ") ||
      auth.user.username ||
      String(auth.userId),
    username: auth.user.username,
    ...profile,
    at: Date.now(),
    approvedAt: Date.now(),
    approvedBy: String(auth.userId),
  };
  delete nextLink.pending;
  await env.KV.put(`link:${code}`, JSON.stringify(nextLink), {
    expirationTtl: 600,
  });
  return ok({ linked: true, code }, env);
};

const linkReject = async (request, env) => {
  const body = await request.json().catch(() => null);
  const code = String(body?.code || "")
    .trim()
    .toUpperCase();
  if (!code) throw new HttpError("أدخل كود الربط.", 400);
  const initData = request.headers.get("x-telegram-init-data") || "";
  let auth;
  try {
    auth = await validateTelegramInitData(initData, env.BOT_TOKEN);
  } catch (error) {
    if (error instanceof MiniAppAuthError)
      throw new HttpError(error.message, error.status, error.code);
    throw error;
  }
  const raw = await env.KV.get(`link:${code}`);
  if (!raw) return ok({ rejected: true }, env);
  const link = JSON.parse(raw);
  if (!link.pending)
    throw new HttpError("لا يوجد طلب ربط معلّق لهذا الكود.", 409, "not_pending");
  if (String(link.pending.chatId) !== String(auth.userId))
    throw new HttpError("هذا الطلب ليس لهذه المحادثة.", 403, "not_pending");
  const nextLink = {
    ...link,
    rejected: true,
    rejectedAt: Date.now(),
    rejectedBy: String(auth.userId),
  };
  delete nextLink.pending;
  await env.KV.put(`link:${code}`, JSON.stringify(nextLink), {
    expirationTtl: 600,
  });
  return ok({ rejected: true }, env);
};

const linkCancel = async (request, env) => {
  const body = await request.json().catch(() => null);
  const code = String(body?.code || "")
    .trim()
    .toUpperCase();
  const clientSecret = String(body?.clientSecret || "").trim();
  if (!code) throw new HttpError("أدخل كود الربط.", 400);
  const raw = await env.KV.get(`link:${code}`);
  if (!raw) return ok({ cancelled: true }, env);
  const link = JSON.parse(raw);
  if (link.clientSecretHash) {
    if (
      !clientSecret ||
      (await sha256Hex(clientSecret)) !== link.clientSecretHash
    )
      throw new HttpError(
        "تحقق الربط غير صالح. أعد إنشاء كود الربط من التطبيق.",
        403,
        "invalid_secret",
      );
  }
  if (link.chatId) {
    if (!link.clientSecretHash)
      throw new HttpError(
        "تم تأكيد الربط بالفعل ولا يمكن إلغاؤه من هنا.",
        409,
      );
    if (link.deviceToken) {
      await env.KV.delete(`device:${link.deviceToken}`);
      await env.KV.delete(`chat:${link.chatId}:${link.deviceToken}`);
    }
    await env.KV.delete(`link:${code}`);
    return ok({ cancelled: true, revoked: true }, env);
  }
  const nextLink = {
    ...link,
    rejected: true,
    rejectedAt: Date.now(),
    rejectedBy: "app",
  };
  delete nextLink.pending;
  await env.KV.put(`link:${code}`, JSON.stringify(nextLink), {
    expirationTtl: 600,
  });
  return ok({ cancelled: true }, env);
};

const recordInstall = async (request, env) => {
  const body = await request.json().catch(() => null);
  const installId = String(body?.installId || "").trim();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(installId))
    throw new HttpError("معرّف التثبيت غير صالح.", 400, "invalid_install");
  const environment = String(body?.environment || "")
    .trim()
    .toLowerCase();
  if (!INSTALL_ENVIRONMENTS.has(environment))
    throw new HttpError("بيئة التثبيت غير صالحة.", 400, "invalid_environment");
  const now = Date.now();
  const installKey = `install:${environment}:${installId}`;
  const existing = await env.KV.get(installKey);
  let firstSeen = now;
  if (existing) {
    try {
      firstSeen = Number(JSON.parse(existing).firstSeen) || now;
    } catch (error) {}
  }
  const record = {
    environment,
    platform: String(body?.platform || "").slice(0, 24),
    arch: String(body?.arch || "").slice(0, 24),
    version: String(body?.version || "").slice(0, 32),
    locale: String(body?.locale || "").slice(0, 8),
    firstSeen,
    lastSeen: now,
  };
  await env.KV.put(installKey, JSON.stringify(record), {
    expirationTtl: INSTALL_TTL_SECONDS,
  });
  await env.KV.put(`active:${environment}:${installId}`, "1", {
    expirationTtl: 30 * 24 * 60 * 60,
  });
  return ok({ recorded: true }, env);
};

const setupWebhook = async (request, env, url) => {
  const key = String(url.searchParams.get("key") || "");
  if (!env.SETUP_KEY || key !== env.SETUP_KEY)
    throw new HttpError("forbidden", 403);
  const webhookUrl = `${url.origin}/telegram/webhook`;
  const result = await tg(env, "setWebhook", {
    url: webhookUrl,
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  await tg(env, "setMyCommands", {
    commands: Object.entries(COMMANDS).map(([command, description]) => ({
      command,
      description,
    })),
  }).catch(() => null);
  await tg(env, "setChatMenuButton", {
    menu_button: {
      type: "web_app",
      text: "📊 الإحصائيات",
      web_app: { url: `${url.origin}/app` },
    },
  }).catch(() => null);
  return ok({ webhook: webhookUrl, result }, env);
};

const linkStatus = async (url, env) => {
  const code = String(url.searchParams.get("code") || "")
    .trim()
    .toUpperCase();
  if (!code) throw new HttpError("أدخل كود الربط.", 400);
  const raw = await env.KV.get(`link:${code}`);
  if (!raw) return ok({ linked: false }, env);
  const link = JSON.parse(raw);
  if (link.clientSecretHash) {
    const provided = String(url.searchParams.get("secret") || "").trim();
    if (!provided || (await sha256Hex(provided)) !== link.clientSecretHash)
      throw new HttpError(
        "تحقق الربط غير صالح. أعد إنشاء كود الربط من التطبيق.",
        403,
        "invalid_secret",
      );
  }
  if (link.rejected) return ok({ linked: false, rejected: true }, env);
  if (!link.chatId) {
    if (link.pending)
      return ok(
        {
          linked: false,
          pending: true,
          pendingChat: {
            chatId: String(link.pending.chatId || ""),
            name:
              link.pending.title ||
              link.pending.username ||
              String(link.pending.chatId || ""),
            username: link.pending.username || "",
          },
        },
        env,
      );
    return ok({ linked: false }, env);
  }
  if (link.deviceToken && link.device) {
    return ok(
      {
        linked: true,
        deviceToken: link.deviceToken,
        chat: chatPayload(link.device),
      },
      env,
    );
  }
  const deviceToken = randomToken();
  const expiresAt = Date.now() + 365 * 24 * 60 * 60 * 1000;
  const device = {
    chatId: String(link.chatId),
    userId: String(link.userId || link.chatId),
    title: link.title || "",
    firstName: link.firstName || "",
    lastName: link.lastName || "",
    username: link.username || "",
    avatar: link.avatar || "",
    linkedAt: Date.now(),
    expiresAt,
  };
  await env.KV.put(`device:${deviceToken}`, JSON.stringify(device));
  await env.KV.put(`chat:${device.chatId}:${deviceToken}`, "1");
  await env.KV.put(
    `link:${code}`,
    JSON.stringify({
      ...link,
      deviceToken,
      device,
      usedAt: Date.now(),
      notified: true,
    }),
    { expirationTtl: 600 },
  );
  if (!link.notified) {
    await reply(
      env,
      device.chatId,
      "✅ تم ربط دفتر الديون بهذه المحادثة بنجاح. يمكنك الآن رفع النسخ الاحتياطية واستعادتها من التطبيق، وفتح لوحة الإحصائيات بأمر /app.",
    );
  }
  return ok({ linked: true, deviceToken, chat: chatPayload(device) }, env);
};

const chatPayload = (device) => ({
  chatId: device.chatId,
  userId: device.userId || device.chatId,
  name:
    [device.firstName, device.lastName].filter(Boolean).join(" ") ||
    device.title ||
    device.username ||
    device.chatId,
  title: device.title || "",
  firstName: device.firstName || "",
  lastName: device.lastName || "",
  username: device.username || "",
  avatar: device.avatar || "",
});

const me = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  return ok({ chat: chatPayload(device) }, env);
};

const status = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  const [database, stats] = await Promise.all([
    latestEntry(env, device.chatId, "database"),
    latestEntry(env, device.chatId, "stats"),
  ]);
  const payload = (entry) =>
    entry
      ? {
          messageId: String(entry.messageId || ""),
          fileId: String(entry.fileId || ""),
          fileName: String(entry.fileName || ""),
          date: String(entry.date || ""),
          ageDays: entryAgeDays(entry),
        }
      : null;
  return ok(
    {
      linked: true,
      version: APP_VERSION,
      chat: chatPayload(device),
      database: payload(database),
      stats: payload(stats),
    },
    env,
  );
};

const uploadBackup = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  const form = await request.formData();
  const file = form.get("file") || form.get("document");
  if (!file || typeof file === "string")
    throw new HttpError("أرفق ملف النسخة الاحتياطية.", 400);
  if (Number(file.size || 0) > MAX_BACKUP_BYTES)
    throw new HttpError(
      "النسخة الاحتياطية أكبر من الحد المسموح (8 ميجابايت).",
      413,
      "backup_too_large",
    );
  const kind =
    String(form.get("kind") || "database") === "stats" ? "stats" : "database";
  const caption = String(form.get("caption") || "");
  const fileName = String(
    form.get("fileName") || file.name || `daftar-al-duyun-${kind}.json`,
  );
  const message = await sendDocument(
    env,
    device.chatId,
    file,
    fileName,
    caption,
  );
  const backup = await storeMessage(
    env,
    device.chatId,
    message,
    kind,
    caption,
  );
  return ok(
    {
      backup,
      messageId: String(message.message_id || ""),
      fileId: message.document?.file_id || "",
    },
    env,
  );
};

const listBackups = async (request, env, url) => {
  const device = await deviceFromRequest(request, env);
  const kind = String(url.searchParams.get("kind") || "").trim();
  const prefix = `msg:${device.chatId}:`;
  const entries = [];
  let cursor;
  do {
    const options = { prefix, limit: 1000 };
    if (cursor) options.cursor = cursor;
    const page = await env.KV.list(options);
    for (const key of page.keys) {
      const raw = await env.KV.get(key.name);
      if (!raw) continue;
      try {
        const entry = JSON.parse(raw);
        if (entry && typeof entry === "object") entries.push(entry);
      } catch (error) {}
    }
    cursor = page.cursor;
  } while (cursor);
  const backups = entries
    .filter((entry) => !kind || entry.kind === kind)
    .sort((left, right) => Number(left.date) - Number(right.date));
  return ok({ backups }, env);
};

const downloadBackup = async (request, env, messageId) => {
  const device = await deviceFromRequest(request, env);
  const raw = await env.KV.get(`msg:${device.chatId}:${messageId}`);
  if (!raw) throw new HttpError("النسخة غير موجودة.", 404);
  const entry = JSON.parse(raw);
  const file = await tg(env, "getFile", { file_id: entry.fileId });
  const upstream = await fetch(
    `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.file_path}`,
  );
  if (!upstream.ok)
    throw new HttpError(`Telegram file HTTP ${upstream.status}`, 502);
  const safeName = String(entry.fileName || "backup.json").replace(
    /["\r\n]/g,
    "_",
  );
  const headers = new Headers({
    ...cors(env),
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-disposition": `attachment; filename="${safeName}"`,
    "access-control-expose-headers": "content-disposition",
  });
  return new Response(upstream.body, { status: 200, headers });
};

const isMissingTelegramMessage = (error) =>
  /message to delete not found|message not found|message_id_invalid/i.test(
    String(error?.message || ""),
  );

const deleteBackup = async (request, env, messageId) => {
  const device = await deviceFromRequest(request, env);
  const id = Number(messageId);
  if (!Number.isFinite(id) || id <= 0)
    throw new HttpError("رقم الرسالة غير صالح.", 400);
  const key = `msg:${device.chatId}:${id}`;
  const raw = await env.KV.get(key);
  if (!raw) throw new HttpError("النسخة غير موجودة.", 404);
  try {
    await tg(env, "deleteMessage", {
      chat_id: device.chatId,
      message_id: id,
    });
  } catch (error) {
    if (!isMissingTelegramMessage(error)) throw error;
  }
  await env.KV.delete(key);
  return ok({ deleted: true }, env);
};

const unlink = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  await env.KV.delete(`device:${device.token}`);
  await env.KV.delete(`chat:${device.chatId}:${device.token}`);
  return ok({ unlinked: true }, env);
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers: cors(env) });
    try {
      if (
        (url.pathname === "/app" || url.pathname === "/app/") &&
        request.method === "GET"
      )
        return new Response(MINIAPP_HTML, { status: 200, headers: HTML_HEADERS });
      if (url.pathname === "/api/health")
        return ok({ service: "daftar-telegram-worker", version: APP_VERSION }, env);
      if (
        url.pathname === "/api/miniapp/summary" &&
        request.method === "GET"
      )
        return await handleMiniAppSummary(request, env);
      if (url.pathname === "/telegram/webhook" && request.method === "POST")
        return await handleWebhook(request, env);
      if (
        url.pathname === "/api/link/start" &&
        (request.method === "POST" || request.method === "GET")
      )
        return await linkStart(request, env);
      if (url.pathname === "/api/link/status" && request.method === "GET")
        return await linkStatus(url, env);
      if (
        url.pathname === "/api/link/miniapp" &&
        request.method === "POST"
      )
        return await linkMiniApp(request, env);
      if (url.pathname === "/api/link/reject" && request.method === "POST")
        return await linkReject(request, env);
      if (url.pathname === "/api/link/cancel" && request.method === "POST")
        return await linkCancel(request, env);
      if (url.pathname === "/api/install" && request.method === "POST")
        return await recordInstall(request, env);
      if (url.pathname === "/api/setup" && request.method === "GET")
        return await setupWebhook(request, env, url);
      if (url.pathname === "/api/me" && request.method === "GET")
        return await me(request, env);
      if (url.pathname === "/api/status" && request.method === "GET")
        return await status(request, env);
      if (url.pathname === "/api/backups" && request.method === "GET")
        return await listBackups(request, env, url);
      if (url.pathname === "/api/backup" && request.method === "POST")
        return await uploadBackup(request, env);
      const match = url.pathname.match(/^\/api\/backup\/([^/]+)$/);
      if (match && request.method === "GET")
        return await downloadBackup(
          request,
          env,
          decodeURIComponent(match[1]),
        );
      if (match && request.method === "DELETE")
        return await deleteBackup(request, env, decodeURIComponent(match[1]));
      if (url.pathname === "/api/unlink" && request.method === "POST")
        return await unlink(request, env);
      return fail("المسار غير موجود.", 404, env);
    } catch (error) {
      return fail(
        error?.message || "خطأ غير متوقع.",
        Number(error?.status) || 500,
        env,
        String(error?.code || ""),
      );
    }
  },
};
