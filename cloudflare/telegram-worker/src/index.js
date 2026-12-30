import { COMMANDS, PRIVACY_URL } from "./config.js";
import { MINIAPP_HTML } from "./miniapp-page.js";
import { MINIAPP_BETA_HTML } from "./miniapp-beta-page.js";
import { APP_VERSION } from "./version.js";
import {
  MiniAppAuthError,
  linkedDeviceForChat,
  validateTelegramInitData,
} from "./miniapp-auth.js";
import {
  TelegramLoginError,
  allowedLoginReturn,
  appendLoginParams,
  loginPageHtml,
  validateTelegramLogin,
} from "./telegram-login.js";

const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

const MINIAPP_SUMMARY_FORMAT = "daftar-al-duyun-miniapp-summary";
const MINIAPP_SUMMARY_VERSION = 1;
const MINIAPP_SUMMARY_MAX_BYTES = 64 * 1024;
const MINIAPP_SUMMARY_TTL_SECONDS = 90 * 24 * 60 * 60;

const htmlCsp = (scriptSrc) =>
  `default-src 'self'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://t.me https://*.telegram.org; connect-src 'self'; frame-src 'self' https://oauth.telegram.org https://t.me https://*.telegram.org; frame-ancestors 'self' https://telegram.org https://*.telegram.org https://web.telegram.org https://*.t.me`;

const HTML_HEADERS = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "content-security-policy": htmlCsp("'self' https://telegram.org"),
};

const miniAppNonce = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const miniAppResponse = (html) => {
  const nonce = miniAppNonce();
  return new Response(html.replace("<script>", `<script nonce="${nonce}">`), {
    status: 200,
    headers: {
      ...HTML_HEADERS,
      "content-security-policy": htmlCsp(
        `'self' 'nonce-${nonce}' https://telegram.org`,
      ),
    },
  });
};

const MAX_BACKUP_BYTES = 8 * 1024 * 1024;
const INSTALL_TTL_SECONDS = 365 * 24 * 60 * 60;
const INSTALL_ACTIVE_MS = 30 * 24 * 60 * 60 * 1000;
const INSTALL_NEW_7D_MS = 7 * 24 * 60 * 60 * 1000;
const INSTALL_NEW_30D_MS = 30 * 24 * 60 * 60 * 1000;
const DEVELOPER_EVENT_PREFIX = "analytics:event:";
const ERROR_LOG_MAX_BYTES = 512 * 1024;
const DEVELOPER_EVENT_TTL_SECONDS = 365 * 24 * 60 * 60;
const DEVELOPER_EVENT_LIMIT = 5000;
const DEVELOPER_EVENT_TYPES = new Set([
  "app.install",
  "app.update",
  "telegram.link",
  "telegram.unlink",
  "dropbox.link",
  "dropbox.unlink",
]);
const GITHUB_RELEASES_CACHE_SECONDS = 15 * 60;
const GITHUB_STALE_CACHE_SECONDS = 7 * 24 * 60 * 60;
const DEFAULT_GITHUB_REPO = "abdookrm/daftar-al-duyun";
const LOGIN_STATE_TTL_SECONDS = 10 * 60;
const LOGIN_CODE_TTL_SECONDS = 2 * 60;
const ACCOUNT_SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const ACCOUNT_SESSION_PREFIX = "account-session:";

class HttpError extends Error {
  constructor(message, status = 400, code = "") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const safeEqual = (left, right) => {
  const a = String(left || "");
  const b = String(right || "");
  let diff = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1)
    diff |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  return diff === 0;
};

const clientIp = (request) =>
  String(
    request.headers.get("cf-connecting-ip") ||
      request.headers.get("x-forwarded-for") ||
      "unknown",
  )
    .split(",")[0]
    .trim();

const rateLimit = async (
  env,
  request,
  scope,
  limit = 60,
  windowSeconds = 60,
) => {
  const bucket = Math.floor(Date.now() / 1000 / windowSeconds);
  const key = `rate:${scope}:${clientIp(request)}:${bucket}`;
  const current = Number(await env.KV.get(key)) || 0;
  if (current >= limit)
    throw new HttpError(
      "طلبات كثيرة الآن. انتظر قليلًا ثم أعد المحاولة.",
      429,
      "rate_limited",
    );
  await env.KV.put(key, String(current + 1), {
    expirationTtl: windowSeconds + 5,
  });
};

const rateLimitGlobal = async (env, scope, limit = 120, windowSeconds = 60) => {
  const bucket = Math.floor(Date.now() / 1000 / windowSeconds);
  const key = `rate:global:${scope}:${bucket}`;
  const current = Number(await env.KV.get(key)) || 0;
  if (current >= limit)
    throw new HttpError(
      "طلبات كثيرة الآن. انتظر قليلًا ثم أعد المحاولة.",
      429,
      "rate_limited",
    );
  await env.KV.put(key, String(current + 1), {
    expirationTtl: windowSeconds + 5,
  });
};

const DEFAULT_APP_ORIGIN =
  "https://daftar-telegram-worker.abdookrm.workers.dev";

const cors = (env) => {
  const configured = String(env.APP_ORIGIN || "").trim();
  return {
    "access-control-allow-origin":
      configured && configured !== "*" ? configured : DEFAULT_APP_ORIGIN,
    "access-control-allow-headers":
      "authorization, content-type, x-telegram-init-data",
    "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
    vary: "origin",
  };
};

const json = (data, status = 200, env) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...cors(env) },
  });

const ok = (data, env) => json({ ok: true, ...data }, 200, env);
const publicJson = (data) =>
  new Response(JSON.stringify({ ok: true, ...data }), {
    status: 200,
    headers: {
      ...JSON_HEADERS,
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,OPTIONS",
    },
  });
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

const accountPayload = (account) =>
  account
    ? {
        id: String(account.id || ""),
        firstName: String(account.firstName || ""),
        lastName: String(account.lastName || ""),
        username: String(account.username || ""),
        photoUrl: String(account.photoUrl || ""),
        languageCode: String(account.languageCode || ""),
        isPremium: Boolean(account.isPremium),
        createdAt: Number(account.createdAt) || 0,
        updatedAt: Number(account.updatedAt) || 0,
        lastLoginAt: Number(account.lastLoginAt) || 0,
      }
    : null;

const saveAccount = async (env, user) => {
  const now = Date.now();
  const account = {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    photoUrl: user.photoUrl,
    languageCode: user.languageCode,
    isPremium: user.isPremium,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };
  const db = cloudDb(env);
  if (db) {
    try {
      const existing = await db
        .prepare(
          "SELECT created_at FROM telegram_accounts WHERE telegram_user_id = ?",
        )
        .bind(account.id)
        .first();
      if (existing?.created_at) account.createdAt = Number(existing.created_at);
      await db
        .prepare(
          `INSERT INTO telegram_accounts
            (telegram_user_id, username, first_name, last_name, photo_url,
             language_code, is_premium, created_at, updated_at, last_login_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(telegram_user_id) DO UPDATE SET
             username = excluded.username,
             first_name = excluded.first_name,
             last_name = excluded.last_name,
             photo_url = excluded.photo_url,
             language_code = excluded.language_code,
             is_premium = excluded.is_premium,
             updated_at = excluded.updated_at,
             last_login_at = excluded.last_login_at`,
        )
        .bind(
          account.id,
          account.username,
          account.firstName,
          account.lastName,
          account.photoUrl,
          account.languageCode,
          account.isPremium ? 1 : 0,
          account.createdAt,
          account.updatedAt,
          account.lastLoginAt,
        )
        .run();
    } catch (error) {
      // D1 is optional. KV keeps login usable when the schema is not applied yet.
    }
  }
  await env.KV.put(`account:${account.id}`, JSON.stringify(account));
  return account;
};

const readAccount = async (env, userId) => {
  const id = String(userId || "");
  if (!id) return null;
  const db = cloudDb(env);
  if (db) {
    try {
      const row = await db
        .prepare("SELECT * FROM telegram_accounts WHERE telegram_user_id = ?")
        .bind(id)
        .first();
      if (row) {
        return accountPayload({
          id: row.telegram_user_id,
          firstName: row.first_name,
          lastName: row.last_name,
          username: row.username,
          photoUrl: row.photo_url,
          languageCode: row.language_code,
          isPremium: Boolean(row.is_premium),
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          lastLoginAt: row.last_login_at,
        });
      }
    } catch (error) {
      // Fall back to KV below.
    }
  }
  const raw = await env.KV.get(`account:${id}`);
  if (!raw) return null;
  try {
    return accountPayload(JSON.parse(raw));
  } catch (error) {
    return null;
  }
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const tg = async (env, method, payload = null) => {
  let failure = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await fetch(
        `https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`,
        {
          method: payload ? "POST" : "GET",
          headers: payload ? { "content-type": "application/json" } : undefined,
          body: payload ? JSON.stringify(payload) : undefined,
          signal: AbortSignal.timeout(10000),
        },
      );
    } catch (error) {
      failure = new HttpError(
        `تعذّر الوصول إلى تيليجرام: ${error?.message || "مهلة"}`,
        504,
        "telegram_unreachable",
      );
      break;
    }
    const data = await response.json().catch(() => null);
    if (response.ok && data?.ok) return data.result;
    failure = new HttpError(
      data?.description || `Telegram HTTP ${response.status}`,
      response.ok ? 502 : response.status,
      response.status === 429 ? "rate_limited" : "",
    );
    failure.description = String(data?.description || "");
    if (response.status === 429 && attempt === 0) {
      await sleep(
        Math.min(Number(data?.parameters?.retry_after) || 1, 5) * 1000,
      );
      continue;
    }
    break;
  }
  throw failure;
};

const BLOCKED_PREFIX = "blocked:";
const blockedKey = (chatId) => `${BLOCKED_PREFIX}${String(chatId)}`;
const BLOCKED_TTL_SECONDS = 30 * 24 * 60 * 60;

const deliveryFailed = (error) => {
  const text = `${error?.message || ""} ${error?.description || ""}`;
  return (
    Number(error?.status) === 403 ||
    /blocked by the user|user is deactivated|chat not found|bot was blocked/i.test(
      text,
    )
  );
};

const markChatUnreachable = async (env, chatId) => {
  try {
    await env.KV.put(blockedKey(chatId), String(Date.now()), {
      expirationTtl: BLOCKED_TTL_SECONDS,
    });
  } catch (error) {}
};

const chatUnreachable = async (env, chatId) => {
  try {
    return Boolean(await env.KV.get(blockedKey(chatId)));
  } catch (error) {
    return false;
  }
};

const THROTTLE_WINDOWS = new Map();
const chatThrottled = (chatId, scope, limit, windowMs) => {
  const key = `${scope}:${String(chatId)}`;
  const now = Date.now();
  if (THROTTLE_WINDOWS.size > 500) THROTTLE_WINDOWS.clear();
  const entry = THROTTLE_WINDOWS.get(key);
  if (!entry || now - entry.start >= windowMs) {
    THROTTLE_WINDOWS.set(key, { start: now, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
};

const reply = async (env, chatId, text, options = {}) => {
  try {
    await tg(env, "sendMessage", {
      chat_id: String(chatId),
      text,
      disable_web_page_preview: true,
      ...options,
    });
    return true;
  } catch (error) {
    if (deliveryFailed(error)) await markChatUnreachable(env, chatId);
    // Linking must not fail just because Telegram could not deliver a notice.
    return false;
  }
};

const replyDevLines = async (env, chatId, lines, options = {}) => {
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
  for (const chunk of chunks) await reply(env, chatId, chunk, options);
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

const backupStorageChatId = (_env, chatId) => String(chatId);

const formatFileSize = (value) => {
  const bytes = Math.max(0, Number(value) || 0);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const captionLine = (value) =>
  String(value || "")
    .replace(/[\r\n]+/g, " ")
    .trim();

const archiveCaption = ({
  device,
  kind,
  fileName,
  size,
  title,
  appVersion,
  schemaVersion,
  deviceId,
  sha256,
}) => {
  const owner =
    [device.firstName, device.lastName].filter(Boolean).join(" ") ||
    device.title ||
    device.username ||
    device.chatId;
  const username = captionLine(device.username);
  const cleanTitle = String(title || "")
    .replace(/\r/g, "")
    .split("\n")
    .filter(
      (line) =>
        !/^DAD-(OWNER|KIND|APP|SCHEMA|DEVICE|SHA256):/i.test(line.trim()),
    )
    .join("\n")
    .trim();
  const lines = [
    cleanTitle ||
      (kind === "stats" ? "إحصائيات دفتر الديون" : "قاعدة بيانات دفتر الديون"),
    "",
    `👤 ${captionLine(owner)}${username ? ` (@${username})` : ""}`,
    `🆔 DAD-OWNER:${device.chatId}`,
    `📦 DAD-KIND:${kind}`,
    `📄 ${captionLine(fileName)} · ${formatFileSize(size)}`,
  ];
  if (appVersion) lines.push(`🏷️ DAD-APP:${appVersion}`);
  if (schemaVersion) lines.push(`🧩 DAD-SCHEMA:${schemaVersion}`);
  if (deviceId) lines.push(`📱 DAD-DEVICE:${deviceId}`);
  if (sha256) lines.push(`🔐 DAD-SHA256:${sha256}`);
  lines.push(`🕒 ${new Date().toISOString()}`);
  return lines.join("\n").slice(0, 1024);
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

const LATIN_AR_LOCALE = "ar-EG-u-nu-latn";

const timeOf = (value) => {
  const time =
    typeof value === "number" ? value : Date.parse(String(value || ""));
  return Number.isFinite(time) && time > 0 ? time : 0;
};

const dateText = (value) => {
  const time = timeOf(value);
  return time
    ? new Date(time).toLocaleString(LATIN_AR_LOCALE, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
};

const ageText = (value) => {
  const time = timeOf(value);
  if (!time) return "";
  const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
  if (days === 0) return "اليوم";
  if (days === 1) return "منذ يوم";
  if (days < 30) return `منذ ${days} يومًا`;
  const months = Math.floor(days / 30);
  return months === 1 ? "منذ شهر" : `منذ ${months} أشهر`;
};

const numberText = (value, currency = "") =>
  `${Number(value || 0).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })}${currency ? ` ${currency}` : ""}`;

const statsText = (stats) => {
  const totals = stats?.totals || {};
  const counts = stats?.counts || {};
  const currency = String(stats?.currency || "");
  const amount = (value) => numberText(value, currency);
  const settled = Number(counts.settledDebts || 0);
  const dueSoon = Number(counts.dueSoonDebts || 0);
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
    settled || dueSoon ? `مسددة: ${settled} · قريبة الاستحقاق: ${dueSoon}` : "",
    stats?.generatedAt
      ? `آخر تحديث من التطبيق: ${dateText(stats.generatedAt)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const readSummary = async (env, chatId) => {
  try {
    const raw = await env.KV.get(`miniapp-summary:${String(chatId)}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch (error) {
    return null;
  }
};

const backupStatusText = (backup) => {
  const status = String(backup?.status || "");
  const at = dateText(backup?.lastBackupAt);
  if (status === "linked")
    return at
      ? `✅ مرتبطة · آخر نسخة ${at} (${ageText(backup?.lastBackupAt)})`
      : "✅ مرتبطة · لا توجد نسخة بعد";
  if (status === "not_linked") return "غير مرتبطة — اربط Dropbox من التطبيق";
  if (status === "error") return "⚠️ خطأ في آخر مزامنة — راجع التطبيق";
  return "غير معروفة — افتح التطبيق لتحديث الحالة";
};

const helpText = (env, chatId) => {
  const lines = ["الأوامر المتاحة:", ""];
  for (const [command, description] of Object.entries(COMMANDS)) {
    lines.push(
      command === "start"
        ? `/start CODE — ${description}`
        : `/${command} — ${description}`,
    );
  }
  if (betaAllowed(env, chatId)) lines.push("/beta — لوحة الإحصائيات (بيتا)");
  return lines.join("\n");
};

const requireLinked = async (env, chatId) => {
  if (await linkedChat(env, chatId)) return true;
  await reply(
    env,
    chatId,
    "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا بكود الربط من التطبيق.",
  );
  return false;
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

const chatDevices = async (env, chatId) => {
  const id = String(chatId);
  const prefix = `chat:${id}:`;
  const page = await env.KV.list({ prefix, limit: 1000 });
  const devices = [];
  for (const key of page.keys) {
    const token = key.name.slice(prefix.length);
    if (!token) continue;
    const raw = await env.KV.get(`device:${token}`);
    if (!raw) continue;
    let device;
    try {
      device = JSON.parse(raw);
    } catch (error) {
      continue;
    }
    if (String(device.chatId) !== id) continue;
    if (device.expiresAt && Number(device.expiresAt) < Date.now()) continue;
    devices.push({ token, device });
  }
  return devices.sort(
    (left, right) =>
      Number(right.device?.linkedAt || 0) - Number(left.device?.linkedAt || 0),
  );
};

const BETA_PREFIX = "beta:";
const betaStore = (env) => env.KV_BETA || env.KV;
const betaKey = (env, key) =>
  env.KV_BETA ? String(key) : `${BETA_PREFIX}${String(key)}`;
const betaPrefix = (env, prefix) =>
  env.KV_BETA ? String(prefix) : `${BETA_PREFIX}${String(prefix)}`;
const betaUserIds = (env) =>
  String(env.BETA_TELEGRAM_USER_IDS || "")
    .split(/[,\s]+/)
    .map((value) => value.trim())
    .filter(Boolean);
const betaAllowed = (env, userId) => {
  const ids = betaUserIds(env);
  // An empty allowlist means "linked users only"; the beta routes still
  // require a linked device/chat, so this does not expose beta data publicly.
  if (!ids.length) return true;
  return ids.includes(String(userId || ""));
};
const requireBetaAccess = (env, device) => {
  if (!betaAllowed(env, device?.userId || device?.chatId))
    throw new HttpError(
      "هذه النسخة التجريبية مخصصة لمستخدمين محددين.",
      403,
      "beta_not_allowed",
    );
};

const cloudDb = (env) => env.DB || null;
const snapshotChannel = (beta) => (beta ? "beta" : "stable");

const recordCloudSnapshot = async (
  env,
  {
    chatId,
    entry,
    schemaVersion = 1,
    appVersion = "",
    deviceId = "",
    sha256 = "",
    channel = "stable",
  } = {},
) => {
  const db = cloudDb(env);
  if (!db || !entry?.messageId) return null;
  const now = Date.now();
  const createdAt = entryTimestamp(entry) || now;
  try {
    await db
      .prepare(
        `INSERT INTO cloud_snapshots
          (chat_id, message_id, kind, file_id, file_name, file_size, sha256,
           schema_version, app_version, device_id, channel, telegram_chat_id,
           created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(chat_id, message_id) DO UPDATE SET
           file_id = excluded.file_id,
           file_name = excluded.file_name,
           file_size = excluded.file_size,
           sha256 = excluded.sha256,
           schema_version = excluded.schema_version,
           app_version = excluded.app_version,
           device_id = excluded.device_id,
           channel = excluded.channel,
           telegram_chat_id = excluded.telegram_chat_id,
           updated_at = excluded.updated_at`,
      )
      .bind(
        String(chatId || ""),
        String(entry.messageId),
        String(entry.kind || "database"),
        String(entry.fileId || ""),
        String(entry.fileName || ""),
        Number(entry.size || 0),
        String(sha256 || ""),
        Math.max(1, Number(schemaVersion) || 1),
        String(appVersion || ""),
        String(deviceId || ""),
        snapshotChannel(channel === "beta"),
        String(entry.telegramChatId || ""),
        createdAt,
        now,
      )
      .run();
    return snapshotPayload(
      await db
        .prepare(
          "SELECT * FROM cloud_snapshots WHERE chat_id = ? AND message_id = ?",
        )
        .bind(String(chatId || ""), String(entry.messageId))
        .first(),
    );
  } catch (error) {
    return null;
  }
};

const snapshotPayload = (row) =>
  row
    ? {
        id: Number(row.id) || 0,
        chatId: String(row.chat_id || ""),
        messageId: String(row.message_id || ""),
        kind: String(row.kind || "snapshot"),
        fileId: String(row.file_id || ""),
        fileName: String(row.file_name || ""),
        size: Number(row.file_size) || 0,
        sha256: String(row.sha256 || ""),
        schemaVersion: Number(row.schema_version) || 1,
        appVersion: String(row.app_version || ""),
        deviceId: String(row.device_id || ""),
        channel: String(row.channel || "stable"),
        telegramChatId: String(row.telegram_chat_id || ""),
        createdAt: Number(row.created_at) || 0,
        updatedAt: Number(row.updated_at) || 0,
      }
    : null;

const listCloudSnapshots = async (
  env,
  chatId,
  { beta = false, limit = 50 } = {},
) => {
  const db = cloudDb(env);
  if (!db) return [];
  try {
    const rows = await db
      .prepare(
        `SELECT * FROM cloud_snapshots
         WHERE chat_id = ? AND channel = ?
         ORDER BY created_at DESC LIMIT ?`,
      )
      .bind(
        String(chatId || ""),
        snapshotChannel(beta),
        Math.max(1, Math.min(100, Number(limit) || 50)),
      )
      .all();
    return (rows?.results || []).map(snapshotPayload).filter(Boolean);
  } catch (error) {
    return [];
  }
};

const latestCloudSnapshot = async (env, chatId, { beta = false } = {}) =>
  (await listCloudSnapshots(env, chatId, { beta, limit: 1 }))[0] || null;

const deleteCloudSnapshot = async (
  env,
  chatId,
  messageId,
  { beta = false } = {},
) => {
  const db = cloudDb(env);
  if (!db) return;
  try {
    await db
      .prepare(
        `DELETE FROM cloud_snapshots
         WHERE chat_id = ? AND message_id = ? AND channel = ?`,
      )
      .bind(
        String(chatId || ""),
        String(messageId || ""),
        snapshotChannel(beta),
      )
      .run();
  } catch (error) {
    // KV/Telegram deletion remains authoritative when D1 is unavailable.
  }
};

const sha256HexBytes = async (buffer) => {
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const entryTimestamp = (entry) => {
  const numeric = Number(entry?.date);
  if (Number.isFinite(numeric) && numeric > 0)
    return numeric < 1e12 ? numeric * 1000 : numeric;
  const parsed = new Date(String(entry?.date || "")).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
};

const latestEntryFrom = async (store, prefix, kind) => {
  const entries = [];
  let cursor;
  do {
    const options = { prefix, limit: 1000 };
    if (cursor) options.cursor = cursor;
    const page = await store.list(options);
    for (const key of page.keys) {
      const raw = await store.get(key.name);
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

const latestEntry = (env, chatId, kind, beta = false) =>
  latestEntryFrom(
    beta ? betaStore(env) : env.KV,
    beta ? betaPrefix(env, `msg:${String(chatId)}:`) : `msg:${String(chatId)}:`,
    kind,
  );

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
  await env.KV.delete(`stats:${id}`);
  await env.KV.delete(`miniapp-summary:${id}`);
  await betaStore(env).delete(betaKey(env, `miniapp-summary:${id}`));
  for (const prefix of [`miniapp:${id}:`, `miniapp-beta:${id}:`]) {
    const cache = await env.KV.list({ prefix, limit: 1000 });
    for (const key of cache.keys) await env.KV.delete(key.name);
  }
  let deleted = 0;
  let profile = null;
  const page = await env.KV.list({ prefix: `chat:${id}:`, limit: 1000 });
  for (const key of page.keys) {
    const token = key.name.slice(`chat:${id}:`.length);
    if (token && !profile) {
      const raw = await env.KV.get(`device:${token}`);
      if (raw) {
        try {
          profile = JSON.parse(raw);
        } catch (error) {}
      }
    }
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
      profile = profile || device;
      await env.KV.delete(key.name);
      deleted += 1;
    } catch (error) {}
  }
  if (deleted)
    await recordDeveloperEvent(env, {
      type: "telegram.unlink",
      chatId: id,
      userId: profile?.userId || "",
      firstName: profile?.firstName || "",
      lastName: profile?.lastName || "",
      username: profile?.username || "",
    }).catch(() => {});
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
  const summary = await readSummary(env, chatId);
  if (summary) {
    await reply(env, chatId, statsText(summary));
    return;
  }
  // Legacy sidecar/message entries from the removed Telegram upload path.
  const sidecarRaw = await env.KV.get(`stats:${chatId}`);
  if (sidecarRaw) {
    try {
      const sidecar = JSON.parse(sidecarRaw);
      if (sidecar && typeof sidecar === "object") {
        await reply(env, chatId, statsText(sidecar));
        return;
      }
    } catch (error) {}
  }
  const legacy = await latestEntry(env, chatId, "stats");
  if (legacy) {
    try {
      const file = await tg(env, "getFile", { file_id: legacy.fileId });
      const response = await fetch(
        `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${file.file_path}`,
      );
      if (!response.ok) throw new HttpError("تعذّر تنزيل ملف الإحصائيات.", 502);
      await reply(env, chatId, statsText(await response.json()));
      return;
    } catch (error) {}
  }
  await reply(
    env,
    chatId,
    "لم يصل ملخص من التطبيق بعد.\nافتح التطبيق مرة واحدة ليُرسل الملخص تلقائيًا، ثم أعد /stats.",
  );
};

const handleStatsCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await requireLinked(env, chatId))) return;
  try {
    await sendStats(env, chatId);
  } catch (error) {
    await reply(
      env,
      chatId,
      "تعذّر عرض الإحصائيات الآن. أعد المحاولة بعد قليل.",
    );
  }
};

const sendMiniAppButton = async (
  env,
  chatId,
  origin,
  text,
  path = "/app",
  label = "📊 فتح لوحة الإحصائيات",
) => {
  await tg(env, "sendMessage", {
    chat_id: String(chatId),
    text,
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: label,
            web_app: { url: `${origin}${path}` },
          },
        ],
      ],
    },
  });
};

const handleAppCommand = async (env, message, origin) => {
  const chatId = String(message.chat.id);
  if (!(await requireLinked(env, chatId))) return;
  try {
    await sendMiniAppButton(
      env,
      chatId,
      origin,
      "📊 لوحة الإحصائيات التفصيلية\n\nملخص مجمّع لدفتر الديون المرتبط بهذه المحادثة، للقراءة فقط.",
    );
  } catch (error) {
    await reply(env, chatId, "تعذّر فتح اللوحة الآن. أعد المحاولة بعد قليل.");
  }
};

const handleBetaCommand = async (env, message, origin) => {
  const chatId = String(message.chat.id);
  if (!betaAllowed(env, chatId)) {
    await reply(env, chatId, "لوحة بيتا غير متاحة لهذا الحساب.");
    return;
  }
  if (!(await requireLinked(env, chatId))) return;
  try {
    await sendMiniAppButton(
      env,
      chatId,
      origin,
      "🧪 لوحة الإحصائيات — بيتا\n\nبيانات معزولة عن الإنتاج. لا تستخدمها كنسخة رسمية.",
      "/app-beta",
      "🧪 فتح لوحة بيتا",
    );
  } catch (error) {
    await reply(env, chatId, "تعذّر فتح لوحة بيتا الآن. أعد المحاولة بعد قليل.");
  }
};

const handleStatusCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await requireLinked(env, chatId))) return;
  const summary = await readSummary(env, chatId);
  const lines = ["📋 حالة دفتر الديون", "", "الربط: ✅ هذه المحادثة مرتبطة"];
  if (!summary) {
    lines.push(
      "الملخص: لم يصل بعد — افتح التطبيق مرة واحدة ليُرسل الملخص تلقائيًا.",
    );
  } else {
    const generatedAt = dateText(summary.generatedAt);
    lines.push(
      generatedAt
        ? `آخر تحديث من التطبيق: ${generatedAt} (${ageText(summary.generatedAt)})`
        : "آخر تحديث من التطبيق: غير معروف",
      `نسخة التطبيق: ${summary.appVersion || "غير معروفة"}`,
      `نسخة Dropbox: ${backupStatusText(summary.backup)}`,
      `الإشعارات: ${summary.notifications?.enabled ? "مفعّلة" : "متوقفة"}`,
    );
    const overdue = Number(summary.counts?.overdueDebts || 0);
    const dueSoon = Number(summary.counts?.dueSoonDebts || 0);
    if (overdue || dueSoon)
      lines.push(`المتأخرات: ${overdue} · قريبة الاستحقاق: ${dueSoon}`);
    const days = generatedAt
      ? Math.floor((Date.now() - timeOf(summary.generatedAt)) / 86400000)
      : 0;
    if (days >= 7) lines.push("", "⚠️ الملخص قديم. افتح التطبيق لتحديثه.");
  }
  lines.push("", "الأوامر: /app /stats /link /help");
  await reply(env, chatId, lines.join("\n"));
};

const handleLinkCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await requireLinked(env, chatId))) return;
  const devices = await chatDevices(env, chatId);
  const profile = chatPayload(devices[0]?.device || {});
  const lines = ["🔗 ربط هذه المحادثة", ""];
  if (profile.name) lines.push(`الحساب: ${profile.name}`);
  lines.push(`الأجهزة المرتبطة: ${devices.length || "—"}`);
  for (const item of devices.slice(0, 5)) {
    const device = item.device || {};
    const label =
      [device.platform, device.app_version || device.appVersion]
        .filter(Boolean)
        .join(" · ") || "جهاز";
    const linked = dateText(device.linkedAt);
    lines.push(
      `• ${label}${linked ? ` — ${linked}` : ""}${ageText(device.linkedAt) ? ` (${ageText(device.linkedAt)})` : ""}`,
    );
  }
  const chats = await chatUnreachable(env, chatId);
  if (chats)
    lines.push(
      "",
      "⚠️ سبق أن أوقفت البوت — أرسل أي رسالة لتستقبل الإشعارات مجددًا.",
    );
  lines.push("", "لفك الربط: /unlink", "للحالة: /status");
  await reply(env, chatId, lines.join("\n"));
};

const handleSettingsCommand = async (env, message) => {
  const chatId = String(message.chat.id);
  if (!(await requireLinked(env, chatId))) return;
  const summary = await readSummary(env, chatId);
  await reply(
    env,
    chatId,
    [
      "⚙️ إعدادات الربط",
      "",
      "الحالة: ✅ مرتبطة بهذه المحادثة الخاصة",
      `لوحة الإحصائيات: /app${betaAllowed(env, chatId) ? " (وبيتا: /beta)" : ""}`,
      `حالة الربط: /link`,
      `الخصوصية: /privacy`,
      `فك الربط: /unlink`,
      "",
      summary
        ? `نسخة Dropbox: ${backupStatusText(summary.backup)}`
        : "نسخة Dropbox: غير معروفة — افتح التطبيق لتحديث الحالة",
      `الإشعارات: ${summary ? (summary.notifications?.enabled ? "مفعّلة" : "متوقفة") : "غير معروفة"}`,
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

const developerStatsChatId = (env) =>
  String(env.DEV_STATS_CHAT_ID || env.ARCHIVE_CHAT_ID || "").trim();

const developerErrorsChatId = (env) =>
  String(
    env.DEV_ERRORS_CHAT_ID ||
      env.DEV_STATS_CHAT_ID ||
      env.ARCHIVE_CHAT_ID ||
      "",
  ).trim();

const developerText = (value, max = 96) =>
  String(value == null ? "" : value)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const cleanErrorLogText = (value) =>
  String(value == null ? "" : value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot[redacted]")
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(
      /((?:access|refresh|device|account)[_-]?token["'\s:=]+)[^\s"',}]+/gi,
      "$1[redacted]",
    )
    .replace(
      /((?:client[_-]?secret|password|pin)["'\s:=]+)[^\s"',}]+/gi,
      "$1[redacted]",
    )
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .replace(/\b[A-Za-z0-9_-]{48,}\b/g, "[redacted]")
    .slice(0, ERROR_LOG_MAX_BYTES);

const developerEventLabel = (type) =>
  ({
    "app.install": "📥 تثبيت جديد",
    "app.update": "🔄 تحديث إصدار",
    "telegram.link": "🔗 ربط تيليجرام",
    "telegram.unlink": "🔓 فك ربط تيليجرام",
    "dropbox.link": "☁️ ربط Dropbox",
    "dropbox.unlink": "☁️ فصل Dropbox",
  })[type] || "حدث";

const developerActor = (event = {}) => {
  const name =
    [event.firstName, event.lastName].filter(Boolean).join(" ") ||
    developerText(event.username, 48) ||
    developerText(event.accountName, 80) ||
    "";
  const chat = String(event.chatId || "");
  const install = developerText(event.installId, 24);
  return [
    chat ? `chat ${chat}` : "",
    name ? developerText(name, 80) : "",
    install ? `install ${install.slice(0, 10)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
};

const cleanDeveloperEvent = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const type = developerText(input.type || input.event, 32);
  if (!DEVELOPER_EVENT_TYPES.has(type)) return null;
  const at = Math.max(0, Number(input.at) || Date.now());
  const chatId = /^\d{1,32}$/.test(String(input.chatId || ""))
    ? String(input.chatId)
    : "";
  const installId = /^[A-Za-z0-9_-]{8,64}$/.test(String(input.installId || ""))
    ? String(input.installId)
    : "";
  return {
    type,
    at,
    installId,
    chatId,
    userId: /^\d{1,32}$/.test(String(input.userId || ""))
      ? String(input.userId)
      : "",
    username: developerText(input.username, 64).replace(/^@+/, ""),
    firstName: developerText(input.firstName, 64),
    lastName: developerText(input.lastName, 64),
    accountName: developerText(input.accountName, 120),
    accountEmail: developerText(input.accountEmail, 160),
    environment: developerText(input.environment, 32),
    channel: input.channel === "beta" ? "beta" : "stable",
    distribution: developerText(input.distribution, 32),
    packageType: developerText(input.packageType, 32),
    platform: developerText(input.platform, 32),
    arch: developerText(input.arch, 32),
    version: developerText(input.version, 40),
    previousVersion: developerText(input.previousVersion, 40),
    versionCode: Math.max(0, Number(input.versionCode) || 0),
    buildId: developerText(input.buildId, 96),
    locale: developerText(input.locale, 12),
  };
};

const developerEventLine = (event, { compact = false } = {}) => {
  const actor = developerActor(event);
  const version =
    event.type === "app.update" && event.previousVersion
      ? `${event.previousVersion} → ${event.version || "?"}`
      : event.version
        ? `v${event.version}`
        : "";
  const platform = [event.platform, event.arch].filter(Boolean).join("/");
  const details = [
    version,
    platform,
    event.channel === "beta" ? "بيتا" : "",
    event.accountName || event.accountEmail || "",
  ].filter(Boolean);
  const when = event.at ? new Date(event.at).toLocaleString("ar-EG") : "";
  if (compact)
    return `${developerEventLabel(event.type)} — ${htmlEscape(actor || "غير معروف")}${details.length ? ` · ${htmlEscape(details.join(" · "))}` : ""}`;
  return [
    `<b>${developerEventLabel(event.type)}</b>`,
    `👤 ${htmlEscape(actor || "غير معروف")}`,
    details.length ? `📦 ${htmlEscape(details.join(" · "))}` : "",
    when ? `🕒 ${htmlEscape(when)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
};

const postDeveloperEvent = async (env, event) => {
  const target = developerStatsChatId(env);
  if (!target) return;
  await tg(env, "sendMessage", {
    chat_id: target,
    text: developerEventLine(event),
    parse_mode: "HTML",
    disable_web_page_preview: true,
  });
};

const recordDeveloperEvent = async (env, input) => {
  const event = cleanDeveloperEvent(input);
  if (!event) return null;
  const key = `${DEVELOPER_EVENT_PREFIX}${String(event.at).padStart(13, "0")}:${randomToken().slice(0, 12)}`;
  await env.KV.put(key, JSON.stringify(event), {
    expirationTtl: DEVELOPER_EVENT_TTL_SECONDS,
  });
  await postDeveloperEvent(env, event).catch(() => {});
  return event;
};

const collectDeveloperEvents = async (env) => {
  const keys = await listKvKeys(env, DEVELOPER_EVENT_PREFIX);
  const records = await mapLimit(keys, 25, async (key) => {
    try {
      const raw = await env.KV.get(key);
      return raw ? cleanDeveloperEvent(JSON.parse(raw)) : null;
    } catch (error) {
      return null;
    }
  });
  return records
    .filter(Boolean)
    .sort((left, right) => right.at - left.at)
    .slice(0, DEVELOPER_EVENT_LIMIT);
};

const installChatKey = (chatId) => `install-chat:${chatId}`;

const installKeyParts = (key) => {
  const parts = String(key || "").split(":");
  if (parts[0] !== "install" || !parts[1]) return null;
  if (parts.length === 2)
    return { installId: parts[1], environment: "", legacy: false };
  return {
    installId: parts.slice(2).join(":"),
    environment: parts[1] || "",
    legacy: true,
  };
};

const collectInstallStats = async (env) => {
  const now = Date.now();
  const activeCutoff = now - INSTALL_ACTIVE_MS;
  const new7Cutoff = now - INSTALL_NEW_7D_MS;
  const new30Cutoff = now - INSTALL_NEW_30D_MS;
  const installKeys = await listKvKeys(env, "install:");

  const records = await mapLimit(installKeys, 25, async (key) => {
    let record = null;
    try {
      const value = await env.KV.get(key);
      record = value ? JSON.parse(value) : null;
    } catch (error) {}
    return { key, record };
  });

  const unique = new Map();
  for (const { key, record } of records) {
    const parsed = installKeyParts(key);
    if (!parsed) continue;
    const candidate = {
      installId: parsed.installId,
      legacy: parsed.legacy,
      environment: String(
        record?.environment || parsed.environment || "unknown",
      ).toLowerCase(),
      record: record && typeof record === "object" ? record : {},
      firstSeen: Number(record?.firstSeen) || 0,
      lastSeen: Number(record?.lastSeen) || 0,
    };
    const current = unique.get(candidate.installId);
    if (
      !current ||
      (current.legacy && !candidate.legacy) ||
      (current.legacy === candidate.legacy &&
        candidate.lastSeen >= current.lastSeen)
    )
      unique.set(candidate.installId, candidate);
  }

  const channels = {
    stable: { channel: "stable", installs: 0, active: 0, new7: 0, new30: 0 },
    beta: { channel: "beta", installs: 0, active: 0, new7: 0, new30: 0 },
  };
  const environments = new Map();
  const versions = new Map();
  const platforms = new Map();
  const uniqueChatIds = new Set();
  let totalActive = 0;
  let new7 = 0;
  let new30 = 0;

  for (const item of unique.values()) {
    const record = item.record;
    const channel = record.channel === "beta" ? "beta" : "stable";
    const environment = item.environment || "unknown";
    const isActive = item.lastSeen >= activeCutoff;
    const isNew7 = item.firstSeen >= new7Cutoff;
    const isNew30 = item.firstSeen >= new30Cutoff;
    const lastSeen = item.lastSeen;

    channels[channel].installs += 1;
    if (isActive) {
      channels[channel].active += 1;
      totalActive += 1;
    }
    if (isNew7) {
      channels[channel].new7 += 1;
      new7 += 1;
    }
    if (isNew30) {
      channels[channel].new30 += 1;
      new30 += 1;
    }

    const environmentKey = `${channel}:${environment}`;
    const environmentEntry = environments.get(environmentKey) || {
      environment,
      channel,
      label: INSTALL_ENV_LABELS[environment] || environment,
      installs: 0,
      active: 0,
      new7: 0,
      new30: 0,
      lastSeen: 0,
    };
    environmentEntry.installs += 1;
    if (isActive) environmentEntry.active += 1;
    if (isNew7) environmentEntry.new7 += 1;
    if (isNew30) environmentEntry.new30 += 1;
    environmentEntry.lastSeen = Math.max(environmentEntry.lastSeen, lastSeen);
    environments.set(environmentKey, environmentEntry);

    const version = String(record.version || "غير معروف").slice(0, 32);
    const versionEntry = versions.get(version) || {
      version,
      installs: 0,
      active: 0,
      new7: 0,
      new30: 0,
      lastSeen: 0,
    };
    versionEntry.installs += 1;
    if (isActive) versionEntry.active += 1;
    if (isNew7) versionEntry.new7 += 1;
    if (isNew30) versionEntry.new30 += 1;
    versionEntry.lastSeen = Math.max(versionEntry.lastSeen, lastSeen);
    versions.set(version, versionEntry);

    const platform =
      `${record.platform || "unknown"}/${record.arch || "unknown"}`.slice(
        0,
        48,
      );
    const platformEntry = platforms.get(platform) || {
      platform,
      installs: 0,
      active: 0,
      new7: 0,
      new30: 0,
      lastSeen: 0,
    };
    platformEntry.installs += 1;
    if (isActive) platformEntry.active += 1;
    if (isNew7) platformEntry.new7 += 1;
    if (isNew30) platformEntry.new30 += 1;
    platformEntry.lastSeen = Math.max(platformEntry.lastSeen, lastSeen);
    platforms.set(platform, platformEntry);

    const chatId = String(record.chatId || "");
    if (chatId) uniqueChatIds.add(chatId);
  }

  const linkedChats = new Set();
  await mapLimit([...uniqueChatIds], 10, async (chatId) => {
    if (await linkedChat(env, chatId)) linkedChats.add(chatId);
  });

  let linkedInstalls = 0;
  let unlinkedInstalls = 0;
  const activeLinkedChats = new Set();
  for (const item of unique.values()) {
    const chatId = String(item.record.chatId || "");
    if (chatId && linkedChats.has(chatId)) {
      linkedInstalls += 1;
      if (item.lastSeen >= activeCutoff) activeLinkedChats.add(chatId);
    } else {
      unlinkedInstalls += 1;
    }
  }

  return {
    totalInstalls: unique.size,
    totalActive,
    inactive30: Math.max(0, unique.size - totalActive),
    new7,
    new30,
    linkedUsers: linkedChats.size,
    activeLinkedUsers: activeLinkedChats.size,
    linkedInstalls,
    unlinkedInstalls,
    installs: [...unique.values()].map((item) => {
      const chatId = String(item.record.chatId || "");
      return {
        installId: item.installId,
        chatId,
        linked: Boolean(chatId && linkedChats.has(chatId)),
        version: String(item.record.version || ""),
        versionCode: Math.max(0, Number(item.record.versionCode) || 0),
        channel: item.record.channel === "beta" ? "beta" : "stable",
        environment: item.environment || "unknown",
        platform: String(item.record.platform || ""),
        arch: String(item.record.arch || ""),
        packageType: String(item.record.packageType || ""),
        distribution: String(item.record.distribution || ""),
        buildId: String(item.record.buildId || ""),
        locale: String(item.record.locale || ""),
        firstSeen: item.firstSeen,
        lastSeen: item.lastSeen,
      };
    }),
    channels: Object.values(channels),
    environments: [...environments.values()].sort(
      (left, right) =>
        right.installs - left.installs ||
        left.channel.localeCompare(right.channel) ||
        left.environment.localeCompare(right.environment),
    ),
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

const collectDeveloperStats = async (env) => {
  const [installs, events] = await Promise.all([
    collectInstallStats(env),
    collectDeveloperEvents(env),
  ]);
  const now = Date.now();
  const cutoff30 = now - INSTALL_NEW_30D_MS;
  const updates = events.filter((event) => event.type === "app.update");
  const telegramLinks = events.filter(
    (event) => event.type === "telegram.link",
  );
  const telegramUnlinks = events.filter(
    (event) => event.type === "telegram.unlink",
  );
  const dropboxLinks = events.filter((event) => event.type === "dropbox.link");
  const dropboxUnlinks = events.filter(
    (event) => event.type === "dropbox.unlink",
  );

  const latestDropbox = new Map();
  for (const event of [...events].reverse()) {
    if (event.type !== "dropbox.link" && event.type !== "dropbox.unlink")
      continue;
    const key = String(
      event.accountEmail ||
        event.accountName ||
        event.installId ||
        event.chatId ||
        "",
    ).toLowerCase();
    if (key) latestDropbox.set(key, event.type);
  }
  const dropboxCurrent = [...latestDropbox.values()].filter(
    (type) => type === "dropbox.link",
  ).length;

  const updatePairs = new Map();
  for (const event of updates) {
    const pair = `${event.previousVersion || "?"} → ${event.version || "?"}`;
    updatePairs.set(pair, (updatePairs.get(pair) || 0) + 1);
  }

  return {
    ...installs,
    events,
    recentInstalls: [...installs.installs]
      .sort((left, right) => right.lastSeen - left.lastSeen)
      .slice(0, 20),
    recentEvents: events.slice(0, 20),
    updates: {
      total: updates.length,
      last30: updates.filter((event) => event.at >= cutoff30).length,
      recent: updates.slice(0, 10),
      pairs: [...updatePairs.entries()]
        .sort((left, right) => right[1] - left[1])
        .slice(0, 8)
        .map(([pair, count]) => ({ pair, count })),
    },
    telegram: {
      current: installs.linkedUsers,
      linked: telegramLinks.length,
      unlinked: telegramUnlinks.length,
      recent: [...telegramLinks, ...telegramUnlinks]
        .sort((left, right) => right.at - left.at)
        .slice(0, 10),
    },
    dropbox: {
      current: dropboxCurrent,
      linked: dropboxLinks.length,
      unlinked: dropboxUnlinks.length,
      recent: [...dropboxLinks, ...dropboxUnlinks]
        .sort((left, right) => right.at - left.at)
        .slice(0, 10),
    },
  };
};

const bundleDescription = (record = {}) => {
  const environment = String(record.environment || "");
  const label =
    INSTALL_ENV_LABELS[environment] ||
    String(record.platform || environment || "غير معروفة");
  const packageType = String(record.packageType || "")
    .trim()
    .toUpperCase();
  const version = String(record.version || "").trim();
  const versionCode = Math.max(0, Number(record.versionCode) || 0);
  const channel = record.channel === "beta" ? "بيتا" : "الإنتاج";
  return [
    label,
    packageType,
    version ? `v${version}${versionCode ? ` (${versionCode})` : ""}` : "",
    channel,
    record.arch ? `معمارية ${String(record.arch).slice(0, 24)}` : "",
    record.distribution
      ? `توزيع ${String(record.distribution).slice(0, 24)}`
      : "",
    record.locale ? `لغة ${String(record.locale).slice(0, 8)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
};

const latestInstallForChat = async (env, chatId) => {
  const id = String(chatId || "");
  if (!id) return null;
  const pointerRaw = await env.KV.get(installChatKey(id));
  if (pointerRaw) {
    try {
      const pointer = JSON.parse(pointerRaw);
      if (pointer?.key) {
        const raw = await env.KV.get(pointer.key);
        if (raw) {
          const record = JSON.parse(raw);
          if (String(record.chatId || "") === id) return record;
        }
        await env.KV.delete(installChatKey(id));
      }
    } catch (error) {}
  }
  const keys = await listKvKeys(env, "install:");
  const records = await mapLimit(keys, 25, async (key) => {
    try {
      const raw = await env.KV.get(key);
      const record = raw ? JSON.parse(raw) : null;
      return record && String(record.chatId || "") === id
        ? { key, record }
        : null;
    } catch (error) {
      return null;
    }
  });
  let best = null;
  for (const item of records) {
    if (!item) continue;
    if (!best || Number(item.record.lastSeen) >= Number(best.record.lastSeen))
      best = item;
  }
  if (!best) return null;
  await env.KV.put(
    installChatKey(id),
    JSON.stringify({
      key: best.key,
      lastSeen: Number(best.record.lastSeen) || 0,
    }),
    { expirationTtl: INSTALL_TTL_SECONDS },
  );
  return best.record;
};

const releaseAssetKind = (name) => {
  const value = String(name || "").toLowerCase();
  if (value === "release-manifest.json") return "manifest";
  if (
    /\.(apk|aab|deb|rpm|appimage|flatpak|exe|msi|dmg|pkg|snap|zip|tar\.gz|7z)$/i.test(
      value,
    )
  )
    return "package";
  return "other";
};

const fetchGithubShieldsFallback = async (env, repo) => {
  const headers = {
    accept: "application/atom+xml,application/json",
    "user-agent": "daftar-al-duyun-worker",
  };
  const feedResponse = await fetch(`https://github.com/${repo}/releases.atom`, {
    headers,
  });
  if (!feedResponse.ok)
    throw new Error(`GitHub feed HTTP ${feedResponse.status}`);
  const feed = await feedResponse.text();
  const tags = [];
  const pattern = /<id>tag:github\.com,2008:Repository\/\d+\/([^<]+)<\/id>/g;
  for (const match of feed.matchAll(pattern)) {
    const tag = decodeURIComponent(match[1]);
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length >= 5) break;
  }
  if (!tags.length) throw new Error("GitHub feed has no releases");

  const results = await Promise.allSettled(
    tags.map(async (tag) => {
      const response = await fetch(
        `https://img.shields.io/github/downloads/${repo}/${encodeURIComponent(tag)}/total.json`,
        {
          headers: {
            accept: "application/json",
            "user-agent": headers["user-agent"],
          },
        },
      );
      if (!response.ok)
        throw new Error(`Shields HTTP ${response.status} for ${tag}`);
      const data = await response.json().catch(() => null);
      const downloads = Number(data?.value);
      if (!Number.isFinite(downloads))
        throw new Error(`Shields value for ${tag}`);
      return {
        tag,
        prerelease: /(?:beta|rc|pre)/i.test(tag),
        downloads,
        packageDownloads: downloads,
        manifestDownloads: 0,
        otherDownloads: 0,
        assets: [],
        assetCount: 0,
      };
    }),
  );
  const releases = results
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);
  if (!releases.length)
    throw new Error("Shields returned no release downloads");

  const payload = {
    repo,
    fetchedAt: Date.now(),
    releases,
    totalOnly: true,
    fallback: "shields",
  };
  await env.KV.put(`dev:github:v2:${repo}`, JSON.stringify(payload), {
    expirationTtl: GITHUB_RELEASES_CACHE_SECONDS,
  });
  await env.KV.put(`dev:github:last:${repo}`, JSON.stringify(payload), {
    expirationTtl: GITHUB_STALE_CACHE_SECONDS,
  });
  return payload;
};

const readGithubCache = async (env, key) => {
  const cached = await env.KV.get(key);
  if (!cached) return null;
  try {
    const parsed = JSON.parse(cached);
    return parsed &&
      Array.isArray(parsed.releases) &&
      parsed.releases.length > 0
      ? parsed
      : null;
  } catch (error) {
    return null;
  }
};

const fetchGithubReleaseDownloads = async (env) => {
  const repo = String(env.GITHUB_REPO || DEFAULT_GITHUB_REPO)
    .trim()
    .replace(/^\/+|\/+$/g, "");
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo))
    throw new Error("invalid GitHub repository");

  const cacheKey = `dev:github:v2:${repo}`;
  const staleKey = `dev:github:last:${repo}`;
  const cached = await readGithubCache(env, cacheKey);
  if (cached) return { ...cached, cached: true };

  try {
    const headers = {
      accept: "application/vnd.github+json",
      "user-agent": "daftar-al-duyun-worker",
    };
    if (env.GITHUB_TOKEN) headers.authorization = `Bearer ${env.GITHUB_TOKEN}`;

    const endpoint = `https://api.github.com/repos/${repo}/releases?per_page=10`;
    let response = await fetch(endpoint, { headers });
    if (!response.ok && env.GITHUB_TOKEN) {
      const publicHeaders = { ...headers };
      delete publicHeaders.authorization;
      response = await fetch(endpoint, { headers: publicHeaders });
    }
    if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
    const data = await response.json().catch(() => []);
    const releases = (Array.isArray(data) ? data : [])
      .filter((release) => release && !release.draft)
      .slice(0, 5)
      .map((release) => {
        const assets = (Array.isArray(release.assets) ? release.assets : [])
          .map((asset) => {
            const name = String(asset?.name || "ملف").slice(0, 48);
            return {
              name,
              kind: releaseAssetKind(name),
              downloads: Number(asset?.download_count) || 0,
            };
          })
          .sort((left, right) => right.downloads - left.downloads);
        const totalDownloads = assets.reduce(
          (sum, asset) => sum + asset.downloads,
          0,
        );
        const packageDownloads = assets
          .filter((asset) => asset.kind === "package")
          .reduce((sum, asset) => sum + asset.downloads, 0);
        const manifestDownloads = assets
          .filter((asset) => asset.kind === "manifest")
          .reduce((sum, asset) => sum + asset.downloads, 0);
        return {
          tag: String(release.tag_name || release.name || "—").slice(0, 40),
          prerelease: Boolean(release.prerelease),
          publishedAt: release.published_at || release.created_at || "",
          downloads: totalDownloads,
          packageDownloads,
          manifestDownloads,
          otherDownloads: Math.max(
            0,
            totalDownloads - packageDownloads - manifestDownloads,
          ),
          assets: assets.slice(0, 3),
          assetCount: assets.length,
        };
      });

    const payload = { repo, fetchedAt: Date.now(), releases };
    await env.KV.put(cacheKey, JSON.stringify(payload), {
      expirationTtl: GITHUB_RELEASES_CACHE_SECONDS,
    });
    await env.KV.put(staleKey, JSON.stringify(payload), {
      expirationTtl: GITHUB_STALE_CACHE_SECONDS,
    });
    return payload;
  } catch (error) {
    const stale = await readGithubCache(env, staleKey);
    if (stale)
      return {
        ...stale,
        cached: true,
        stale: true,
        error: String(error?.message || error || "").slice(0, 120),
      };
    try {
      return await fetchGithubShieldsFallback(env, repo);
    } catch (fallbackError) {
      throw new Error(
        `${String(error?.message || error)}; ${String(
          fallbackError?.message || fallbackError,
        )}`.slice(0, 200),
      );
    }
  }
};

const linkedChatIds = async (env) => {
  const ids = new Set();
  let cursor;
  do {
    const options = { prefix: "chat:", limit: 1000 };
    if (cursor) options.cursor = cursor;
    const page = await env.KV.list(options);
    for (const key of page.keys) {
      const parts = String(key.name || "").split(":");
      if (parts[0] === "chat" && parts[1]) ids.add(parts[1]);
    }
    cursor = page.cursor;
  } while (cursor);
  return [...ids];
};

const NOTIFY_PENDING_PREFIX = "notify:pending:";
const notifyPendingKey = (chatId) => `${NOTIFY_PENDING_PREFIX}${chatId}`;

const isDeveloperChat = (env, message) => {
  const chatId = String(message?.chat?.id || "");
  const senderId = String(message?.from?.id || "");
  return (
    message?.chat?.type === "private" &&
    chatId === senderId &&
    devUserIds(env).includes(senderId)
  );
};

const isDeveloperCallback = (env, callback) => {
  const chatId = String(
    callback?.message?.chat?.id || callback?.from?.id || "",
  );
  const senderId = String(callback?.from?.id || "");
  const chatType = callback?.message?.chat?.type;
  return (
    (!chatType || chatType === "private") &&
    chatId === senderId &&
    devUserIds(env).includes(senderId)
  );
};

const readNotifyPending = async (env, chatId) => {
  const raw = await env.KV.get(notifyPendingKey(chatId));
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : null;
  } catch (error) {
    return null;
  }
};

const writeNotifyPending = async (env, chatId, pending) => {
  await env.KV.put(notifyPendingKey(chatId), JSON.stringify(pending), {
    expirationTtl: 600,
  });
};

const clearNotifyPending = (env, chatId) =>
  env.KV.delete(notifyPendingKey(chatId));

const DEV_REPLY_PENDING_PREFIX = "devreply:pending:";
const DEV_REPLY_TTL_SECONDS = 10 * 60;
const ANNOUNCEMENT_INDEX_PREFIX = "announcement-id:";

const devReplyPendingKey = (chatId) => `${DEV_REPLY_PENDING_PREFIX}${chatId}`;

const htmlEscape = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const readDevReplyPending = async (env, chatId) => {
  const raw = await env.KV.get(devReplyPendingKey(chatId));
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : null;
  } catch (error) {
    return null;
  }
};

const readAnnouncementById = async (env, id) => {
  const clean = String(id || "").trim();
  if (!clean) return null;
  const raw = await env.KV.get(`${ANNOUNCEMENT_INDEX_PREFIX}${clean}`);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : null;
  } catch (error) {
    return null;
  }
};

const handleDeveloperReplyRequest = async (env, callback, announcementId) => {
  const chatId = String(
    callback?.message?.chat?.id || callback?.from?.id || "",
  );
  const senderId = String(callback?.from?.id || "");
  if (!chatId || chatId !== senderId) {
    await answerCallbackQuery(
      env,
      callback.id,
      "هذا الإجراء متاح في المحادثة الخاصة فقط",
    );
    return;
  }
  const announcement = await readAnnouncementById(env, announcementId);
  await env.KV.put(
    devReplyPendingKey(chatId),
    JSON.stringify({
      announcementId: String(announcementId || ""),
      announcementText: String(announcement?.text || "").slice(0, 800),
      at: Date.now(),
    }),
    { expirationTtl: DEV_REPLY_TTL_SECONDS },
  );
  await answerCallbackQuery(env, callback.id, "أرسل ردك الآن");
  await reply(
    env,
    chatId,
    "✍️ أرسل ردك على إشعار المطور الآن.\nسيصل ردك إلى المطور في محادثته الخاصة فقط.",
    {
      reply_markup: {
        force_reply: true,
        selective: true,
        input_field_placeholder: "اكتب ردك هنا",
      },
    },
  );
};

const handleDeveloperReplyText = async (env, message) => {
  const chatId = String(message?.chat?.id || "");
  if (!chatId) return false;
  const pending = await readDevReplyPending(env, chatId);
  if (!pending) return false;
  if (Date.now() - Number(pending.at || 0) > DEV_REPLY_TTL_SECONDS * 1000) {
    await env.KV.delete(devReplyPendingKey(chatId));
    return false;
  }
  const text = String(message.text || "").trim();
  if (!text) return false;
  if (text.startsWith("/")) return false;
  await env.KV.delete(devReplyPendingKey(chatId));

  const linked = await linkedDeviceForChat(env, chatId).catch(() => null);
  const device = linked?.device || null;
  const install = await latestInstallForChat(env, chatId).catch(() => null);
  const from = message.from || {};
  const userId = String(device?.userId || from.id || chatId);
  const name =
    [device?.firstName, device?.lastName].filter(Boolean).join(" ") ||
    device?.title ||
    device?.username ||
    [from.first_name, from.last_name].filter(Boolean).join(" ") ||
    from.username ||
    chatId;
  const username = String(device?.username || from.username || "");
  const mention = `<a href="tg://user?id=${encodeURIComponent(
    userId,
  )}">${htmlEscape(name)}</a>`;
  const lines = [
    "📩 <b>رد على إشعار المطور</b>",
    `👤 مستخدم تطبيق مدير الديون: ${mention}${
      username ? ` · @${htmlEscape(username)}` : ""
    }`,
    `🆔 المعرّف الثابت: <code>${htmlEscape(userId)}</code>`,
    linked ? "🔗 الحساب مرتبط بالتطبيق" : "🔓 الحساب غير مرتبط بالتطبيق",
    `📦 الحزمة المثبتة: ${
      install ? htmlEscape(bundleDescription(install)) : "غير معروفة"
    }`,
    `🕒 ${htmlEscape(new Date().toLocaleString("ar-EG"))}`,
  ];
  if (pending.announcementText)
    lines.push("", "📣 الإشعار الأصلي:", htmlEscape(pending.announcementText));
  lines.push("", "💬 الرد:", htmlEscape(text.slice(0, 2500)));
  const body = lines.join("\n");
  let delivered = 0;
  await mapLimit(devUserIds(env), 4, async (devId) => {
    try {
      await tg(env, "sendMessage", {
        chat_id: devId,
        text: body,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      });
      delivered += 1;
    } catch (error) {}
  });
  await reply(
    env,
    chatId,
    delivered
      ? "✅ تم إرسال ردك إلى المطور."
      : "⚠️ تعذّر إرسال الرد الآن. حاول لاحقًا.",
  );
  return true;
};

const notifyTargetLabel = (target = {}) =>
  target.mode === "version"
    ? `الإصدار ${target.version || "غير محدد"}`
    : "جميع المستخدمين";

const notifyRecipients = async (env, target = {}) => {
  if (target.mode !== "version") return linkedChatIds(env);
  const version = String(target.version || "").trim();
  if (!version) return [];
  const stats = await collectInstallStats(env);
  const chats = stats.installs
    .filter((item) => item.version === version && item.chatId)
    .map((item) => item.chatId);
  const unique = [...new Set(chats)];
  const linked = await mapLimit(unique, 10, async (id) =>
    (await linkedChat(env, id)) ? id : "",
  );
  return linked.filter(Boolean);
};

const storeAnnouncement = async (env, target, text) => {
  const createdAt = Date.now();
  const id =
    globalThis.crypto?.randomUUID?.() ||
    `${createdAt}-${Math.random().toString(36).slice(2, 12)}`;
  const announcement = {
    id,
    text: String(text || "").slice(0, 3500),
    mode: target.mode === "version" ? "version" : "all",
    version: target.mode === "version" ? String(target.version || "") : "",
    createdAt,
  };
  await env.KV.put(
    `announcement:${createdAt}-${id}`,
    JSON.stringify(announcement),
    {
      expirationTtl: 90 * 24 * 60 * 60,
    },
  );
  await env.KV.put(
    `${ANNOUNCEMENT_INDEX_PREFIX}${id}`,
    JSON.stringify(announcement),
    {
      expirationTtl: 90 * 24 * 60 * 60,
    },
  );
  return announcement;
};

const readAnnouncements = async (
  env,
  { since = 0, version = "", mode = "", limit = 50 } = {},
) => {
  const keys = await listKvKeys(env, "announcement:");
  const records = await mapLimit(keys, 25, async (key) => {
    try {
      const raw = await env.KV.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  });
  return records
    .filter(
      (item) =>
        item &&
        Number(item.createdAt) > Number(since || 0) &&
        (!mode || item.mode === mode) &&
        (item.mode !== "version" || item.version === version),
    )
    .sort((left, right) => Number(left.createdAt) - Number(right.createdAt))
    .slice(-Math.max(1, Number(limit) || 50));
};

const listAnnouncements = async (request, env) => {
  await rateLimit(env, request, "announcements", 240, 60);
  const url = new URL(request.url);
  const version = String(url.searchParams.get("version") || "").slice(0, 32);
  const since = Math.max(0, Number(url.searchParams.get("since")) || 0);
  return publicJson({
    announcements: await readAnnouncements(env, { since, version }),
  });
};

const sendNotifyBroadcast = async (env, chatId, target, rawText) => {
  const text = String(rawText || "")
    .trim()
    .slice(0, 3500);
  if (!text) {
    await reply(
      env,
      chatId,
      "أرسل نص الإشعار بعد اختيار المستهدف، أو استخدم /notify all نص الإشعار.",
    );
    return { sent: 0, failed: 0 };
  }
  const announcement = await storeAnnouncement(env, target, text);
  const ids = await notifyRecipients(env, target);
  if (!ids.length) {
    await reply(
      env,
      chatId,
      target.mode === "version"
        ? `تم حفظ الإشعار لتطبيقات ${notifyTargetLabel(target)}، ولا توجد محادثات تيليجرام مرتبطة بهذا الإصدار.`
        : "تم حفظ الإشعار لتطبيقات المستخدمين، ولا توجد محادثات تيليجرام مرتبطة بعد.",
    );
    return { sent: 0, failed: 0, announcement };
  }
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  await mapLimit(ids.slice(0, 500), 4, async (id) => {
    if (await chatUnreachable(env, id)) {
      skipped += 1;
      return;
    }
    try {
      await tg(env, "sendMessage", {
        chat_id: id,
        text: `📣 إشعار من مطوّر دفتر الديون\n\n${text}`,
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "💬 رد على المطور",
                callback_data: `devreply:${announcement.id}`,
              },
            ],
          ],
        },
      });
      sent += 1;
    } catch (error) {
      failed += 1;
    }
  });
  await reply(
    env,
    chatId,
    `تم إرسال الإشعار إلى ${sent} محادثة من ${notifyTargetLabel(target)}${
      failed ? `، وفشل ${failed}` : ""
    }${skipped ? `، وتُخطّي ${skipped} لم يعد يستقبل البوت` : ""}.`,
  );
  return { sent, failed, announcement };
};

const notifyVersionChooser = async (env, chatId) => {
  const stats = await collectInstallStats(env);
  const versions = stats.versions
    .filter((item) => item.version && item.version !== "غير معروف")
    .slice(0, 20);
  if (!versions.length) {
    await reply(env, chatId, "لا توجد إصدارات مسجّلة بعد.");
    return;
  }
  await reply(
    env,
    chatId,
    "اختر الإصدار الذي تريد إرسال الإشعار لمستخدميه، أو استخدم /notify version <الإصدار> <النص>:",
    {
      reply_markup: {
        inline_keyboard: [
          ...versions.map((item) => [
            {
              text: `${item.version} · ${item.installs} تثبيت`,
              callback_data: `notify:ver:${encodeURIComponent(item.version)}`,
            },
          ]),
          [{ text: "إلغاء", callback_data: "notify:cancel" }],
        ],
      },
    },
  );
};

const ensureCallbackUpdates = async (env) => {
  try {
    const info = await tg(env, "getWebhookInfo");
    const allowed = Array.isArray(info?.allowed_updates)
      ? info.allowed_updates
      : [];
    if (allowed.includes("callback_query") || !info?.url) return;
    await tg(env, "setWebhook", {
      url: info.url,
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: [...new Set([...allowed, "message", "callback_query"])],
    });
  } catch (error) {}
};

const notifyChooser = async (env, chatId) => {
  await reply(env, chatId, "اختر مستهدفي الإشعار الجماعي:", {
    reply_markup: {
      inline_keyboard: [
        [{ text: "📣 جميع المستخدمين", callback_data: "notify:all" }],
        [{ text: "🎯 إصدار محدد", callback_data: "notify:versions" }],
        [{ text: "إلغاء", callback_data: "notify:cancel" }],
      ],
    },
  });
};

const handleNotifyCommand = async (env, message, body = "") => {
  const chatId = String(message.chat.id);
  if (!isDeveloperChat(env, message)) {
    await reply(env, chatId, "الأمر غير متاح.");
    return;
  }
  await ensureCallbackUpdates(env);
  const raw = String(body || "").trim();
  if (!raw) {
    await notifyChooser(env, chatId);
    return;
  }
  const versionMatch = raw.match(/^(?:version|إصدار)\s+(\S+)\s+([\s\S]+)$/i);
  if (versionMatch) {
    await sendNotifyBroadcast(
      env,
      chatId,
      { mode: "version", version: versionMatch[1] },
      versionMatch[2],
    );
    return;
  }
  if (/^(?:version|إصدار)$/i.test(raw)) {
    await notifyVersionChooser(env, chatId);
    return;
  }
  const versionOnly = raw.match(/^(?:version|إصدار)\s+(\S+)$/i);
  if (versionOnly) {
    await writeNotifyPending(env, chatId, {
      mode: "version",
      version: versionOnly[1],
      at: Date.now(),
    });
    await reply(
      env,
      chatId,
      `أرسل نص الإشعار الآن لإرساله إلى مستخدمي الإصدار ${versionOnly[1]}.`,
    );
    return;
  }
  const allMatch = raw.match(/^(?:all|الكل)\s+([\s\S]+)$/i);
  if (allMatch) {
    await sendNotifyBroadcast(env, chatId, { mode: "all" }, allMatch[1]);
    return;
  }
  if (/^(?:all|الكل)$/i.test(raw)) {
    await writeNotifyPending(env, chatId, { mode: "all", at: Date.now() });
    await reply(
      env,
      chatId,
      "أرسل نص الإشعار الآن لإرساله إلى جميع المستخدمين.",
    );
    return;
  }
  // Backward-compatible: /notify <text> broadcasts to everyone.
  await sendNotifyBroadcast(env, chatId, { mode: "all" }, raw);
};

const handleNotifyText = async (env, message) => {
  const chatId = String(message.chat?.id || "");
  if (!chatId || !isDeveloperChat(env, message)) return false;
  const pending = await readNotifyPending(env, chatId);
  if (!pending) return false;
  await clearNotifyPending(env, chatId);
  await sendNotifyBroadcast(env, chatId, pending, message.text || "");
  return true;
};

const handleNotifyCallback = async (env, callback) => {
  const chatId = String(
    callback?.message?.chat?.id || callback?.from?.id || "",
  );
  if (!isDeveloperCallback(env, callback)) {
    await answerCallbackQuery(env, callback.id, "هذا الأمر للمطور فقط");
    return;
  }
  const data = String(callback.data || "");
  if (data === "notify:all") {
    await writeNotifyPending(env, chatId, { mode: "all", at: Date.now() });
    await answerCallbackQuery(env, callback.id, "أرسل نص الإشعار الآن");
    await reply(
      env,
      chatId,
      "أرسل نص الإشعار الآن لإرساله إلى جميع المستخدمين.",
    );
    return;
  }
  if (data === "notify:versions") {
    await answerCallbackQuery(env, callback.id, "اختر الإصدار");
    await notifyVersionChooser(env, chatId);
    return;
  }
  if (data.startsWith("notify:ver:")) {
    let version = "";
    try {
      version = decodeURIComponent(data.slice("notify:ver:".length));
    } catch (error) {
      version = "";
    }
    if (!version) {
      await answerCallbackQuery(env, callback.id, "إصدار غير صالح");
      return;
    }
    await writeNotifyPending(env, chatId, {
      mode: "version",
      version,
      at: Date.now(),
    });
    await answerCallbackQuery(env, callback.id, `تم اختيار ${version}`);
    await reply(
      env,
      chatId,
      `أرسل نص الإشعار الآن لإرساله إلى مستخدمي الإصدار ${version}.`,
    );
    return;
  }
  if (data === "notify:cancel") {
    await clearNotifyPending(env, chatId);
    await answerCallbackQuery(env, callback.id, "تم الإلغاء");
    await reply(env, chatId, "تم إلغاء الإشعار الجماعي.");
  }
};

const statsBar = (value, total, width = 10) => {
  const numeric = Math.max(0, Number(value) || 0);
  const denominator = Math.max(0, Number(total) || 0);
  const ratio = denominator > 0 ? Math.min(1, numeric / denominator) : 0;
  const filled =
    numeric > 0 ? Math.min(width, Math.max(1, Math.round(ratio * width))) : 0;
  return `<code>${"█".repeat(filled)}${"░".repeat(width - filled)}</code>`;
};

const statsPercent = (value, total) => {
  const numeric = Math.max(0, Number(value) || 0);
  const denominator = Math.max(0, Number(total) || 0);
  return denominator > 0
    ? `${Math.round((numeric / denominator) * 100)}%`
    : "0%";
};

const statsNumber = (value) => `<b>${Math.max(0, Number(value) || 0)}</b>`;

const postDeveloperSummary = async (env, stats) => {
  const target = developerStatsChatId(env);
  if (!target) return;
  const lines = [
    "<b>📊 ملخص إحصائيات المطور</b>",
    `<i>${htmlEscape(new Date().toLocaleString("ar-EG"))}</i>`,
    "",
    `📥 التثبيتات: ${statsNumber(stats.totalInstalls)} · النشطة: ${statsNumber(stats.totalActive)} · الجديدة 30 يومًا: ${statsNumber(stats.new30)}`,
    `🔄 التحديثات: ${statsNumber(stats.updates.total)} · آخر 30 يومًا: ${statsNumber(stats.updates.last30)}`,
    `🔗 تيليجرام: مرتبط حاليًا ${statsNumber(stats.telegram.current)} · ربط ${statsNumber(stats.telegram.linked)} · فك ${statsNumber(stats.telegram.unlinked)}`,
    `☁️ Dropbox: مرتبط حاليًا ${statsNumber(stats.dropbox.current)} · ربط ${statsNumber(stats.dropbox.linked)} · فصل ${statsNumber(stats.dropbox.unlinked)}`,
    "",
    "<b>أحدث الأحداث</b>",
    ...(stats.recentEvents.length
      ? stats.recentEvents
          .slice(0, 8)
          .map((event) => `• ${developerEventLine(event, { compact: true })}`)
      : ["• لا توجد أحداث بعد."]),
  ];
  await tg(env, "sendMessage", {
    chat_id: target,
    text: lines.join("\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true,
  });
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

  const [stats, downloadsResult] = await Promise.all([
    collectDeveloperStats(env),
    fetchGithubReleaseDownloads(env)
      .then((data) => ({ data }))
      .catch((error) => ({ error })),
  ]);
  const downloads = downloadsResult.data;
  const total = stats.totalInstalls;
  const lines = [
    "<b>📊 إحصائيات دفتر الديون</b>",
    `<i>آخر تحديث: ${htmlEscape(new Date().toLocaleString("ar-EG"))}</i>`,
    "━━━━━━━━━━━━━━",
    "<b>📥 التثبيتات</b>",
    `• مسجلة: ${statsNumber(total)}`,
    `• نشطة خلال 30 يومًا: ${statsNumber(stats.totalActive)}`,
    `• غير نشطة أكثر من 30 يومًا: ${statsNumber(stats.inactive30)}`,
    `• جديدة خلال 7 أيام: ${statsNumber(stats.new7)}`,
    `• جديدة خلال 30 يومًا: ${statsNumber(stats.new30)}`,
    "",
    "<b>👥 الحسابات المرتبطة</b>",
    `• حسابات مرتبطة بتليجرام: ${statsNumber(stats.linkedUsers)}`,
    `• حسابات مرتبطة نشطة: ${statsNumber(stats.activeLinkedUsers)}`,
    `• تثبيتات مرتبطة: ${statsNumber(stats.linkedInstalls)}`,
    `• تثبيتات غير مرتبطة: ${statsNumber(stats.unlinkedInstalls)}`,
    "",
    "<b>🔄 تحديثات التطبيق</b>",
    `• إجمالي التحديثات: ${statsNumber(stats.updates.total)}`,
    `• خلال 30 يومًا: ${statsNumber(stats.updates.last30)}`,
    ...(stats.updates.pairs.length
      ? stats.updates.pairs.map(
          (item) =>
            `• <code>${htmlEscape(item.pair)}</code>: ${statsNumber(item.count)}`,
        )
      : ["• لا توجد تحديثات مسجلة بعد."]),
    "",
    "<b>🔗 تيليجرام</b>",
    `• مرتبط حاليًا: ${statsNumber(stats.telegram.current)}`,
    `• عمليات ربط مسجلة: ${statsNumber(stats.telegram.linked)}`,
    `• عمليات فك ربط: ${statsNumber(stats.telegram.unlinked)}`,
    ...(stats.telegram.recent.length
      ? stats.telegram.recent
          .slice(0, 6)
          .map((event) => `• ${developerEventLine(event, { compact: true })}`)
      : ["• لا توجد أحداث ربط بعد."]),
    "",
    "<b>☁️ Dropbox</b>",
    `• مرتبط حاليًا: ${statsNumber(stats.dropbox.current)}`,
    `• عمليات ربط مسجلة: ${statsNumber(stats.dropbox.linked)}`,
    `• عمليات فصل: ${statsNumber(stats.dropbox.unlinked)}`,
    ...(stats.dropbox.recent.length
      ? stats.dropbox.recent
          .slice(0, 6)
          .map((event) => `• ${developerEventLine(event, { compact: true })}`)
      : ["• لا توجد أحداث Dropbox بعد."]),
    "",
    "<b>📡 القنوات</b>",
  ];

  for (const item of stats.channels) {
    const label = item.channel === "beta" ? "بيتا" : "الإنتاج";
    lines.push(
      `• ${label}: ${statsNumber(item.installs)} · نشط ${statsNumber(item.active)}`,
    );
    lines.push(
      `  ${statsBar(item.installs, total)} ${statsPercent(item.installs, total)}`,
    );
  }

  lines.push("", "<b>🌐 البيئات</b>");
  if (!stats.environments.length) {
    lines.push("• لا توجد بيانات بعد.");
  } else {
    for (const item of stats.environments) {
      const label = `${htmlEscape(item.label)}${
        item.channel === "beta" ? " <i>(بيتا)</i>" : ""
      }`;
      lines.push(
        `• ${label}: ${statsNumber(item.installs)} · نشط ${statsNumber(item.active)}`,
      );
      lines.push(
        `  ${statsBar(item.installs, total)} ${statsPercent(item.installs, total)}`,
      );
    }
  }

  if (stats.versions.length) {
    lines.push("", "<b>🏷️ الإصدارات</b>");
    for (const item of stats.versions.slice(0, 8)) {
      lines.push(
        `• <b>${htmlEscape(item.version)}</b>: ${statsNumber(item.installs)} · نشط ${statsNumber(item.active)} · ${statsBar(item.installs, total)} ${statsPercent(item.installs, total)}`,
      );
      lines.push(`  <i>آخر نشاط: ${htmlEscape(devDate(item.lastSeen))}</i>`);
    }
    if (stats.versions.length > 8)
      lines.push(`• ... و${stats.versions.length - 8} إصدارًا آخر`);
  }

  if (stats.platforms.length) {
    lines.push("", "<b>🖥️ المنصات</b>");
    for (const item of stats.platforms.slice(0, 8)) {
      lines.push(
        `• <code>${htmlEscape(item.platform)}</code>: ${statsNumber(item.installs)} · نشط ${statsNumber(item.active)}`,
      );
      lines.push(
        `  ${statsBar(item.installs, total)} ${statsPercent(item.installs, total)}`,
      );
    }
    if (stats.platforms.length > 8)
      lines.push(`• ... و${stats.platforms.length - 8} أخرى`);
  }

  lines.push("", "<b>👤 أحدث التثبيتات</b>");
  if (!stats.recentInstalls.length) {
    lines.push("• لا توجد تثبيتات مسجلة بعد.");
  } else {
    for (const item of stats.recentInstalls.slice(0, 8)) {
      const who = [
        item.chatId ? `chat ${item.chatId}` : "",
        item.installId ? `install ${String(item.installId).slice(0, 10)}` : "",
        item.version ? `v${item.version}` : "",
        [item.platform, item.arch].filter(Boolean).join("/"),
        item.channel === "beta" ? "بيتا" : "",
      ]
        .filter(Boolean)
        .join(" · ");
      lines.push(
        `• ${htmlEscape(who || "غير معروف")} <i>${htmlEscape(devDate(item.lastSeen))}</i>`,
      );
    }
  }

  lines.push("", "<b>🧾 أحدث أحداث المطور</b>");
  if (!stats.recentEvents.length) {
    lines.push("• لا توجد أحداث بعد.");
  } else {
    for (const event of stats.recentEvents.slice(0, 10))
      lines.push(`• ${developerEventLine(event, { compact: true })}`);
  }

  lines.push("", "<b>⬇️ تنزيلات GitHub</b>");
  if (!downloads) {
    const reason = String(downloadsResult.error?.message || "").slice(0, 120);
    lines.push(
      `• تعذر جلب بيانات التنزيلات الآن${reason ? ` (${htmlEscape(reason)})` : ""}.`,
    );
  } else if (!downloads.releases.length) {
    lines.push("• لا توجد إصدارات منشورة.");
  } else {
    if (downloads.stale)
      lines.push(
        `<i>• آخر بيانات معروفة؛ تعذر تحديثها الآن${
          downloads.error ? ` (${htmlEscape(downloads.error)})` : ""
        }.</i>`,
      );
    if (downloads.fallback === "shields")
      lines.push(
        "<i>• GitHub API غير متاح؛ الأعداد الإجمالية من Shields.io.</i>",
      );
    const totalDownloads = downloads.releases.reduce(
      (sum, release) => sum + release.downloads,
      0,
    );
    if (downloads.totalOnly) {
      lines.push(`• الإجمالي: ${statsNumber(totalDownloads)}`);
      for (const release of downloads.releases) {
        lines.push(
          `• <b>${htmlEscape(release.tag)}</b>${
            release.prerelease ? " <i>(تجريبي)</i>" : ""
          }: ${statsNumber(release.downloads)} تنزيلًا`,
        );
        lines.push(
          `  ${statsBar(release.downloads, totalDownloads)} ${statsPercent(release.downloads, totalDownloads)}`,
        );
      }
    } else {
      const packageDownloads = downloads.releases.reduce(
        (sum, release) => sum + (Number(release.packageDownloads) || 0),
        0,
      );
      const manifestDownloads = downloads.releases.reduce(
        (sum, release) => sum + (Number(release.manifestDownloads) || 0),
        0,
      );
      const otherDownloads = downloads.releases.reduce(
        (sum, release) => sum + (Number(release.otherDownloads) || 0),
        0,
      );
      lines.push(
        `• الحزم: ${statsNumber(packageDownloads)} · فحوصات التحديث: ${statsNumber(manifestDownloads)}${
          otherDownloads ? ` · أخرى: ${statsNumber(otherDownloads)}` : ""
        }`,
      );
      lines.push(`• الإجمالي: ${statsNumber(totalDownloads)}`);
      for (const release of downloads.releases) {
        lines.push(
          `• <b>${htmlEscape(release.tag)}</b>${
            release.prerelease ? " <i>(تجريبي)</i>" : ""
          }: ${statsNumber(release.downloads)} تنزيلًا`,
        );
        lines.push(
          `  ${statsBar(release.downloads, totalDownloads)} ${statsPercent(release.downloads, totalDownloads)}`,
        );
        const assets = (release.assets || [])
          .slice(0, 3)
          .map(
            (asset) =>
              `${htmlEscape(asset.name)}: ${Number(asset.downloads) || 0}`,
          )
          .join(" · ");
        if (assets) lines.push(`  <i>${assets}</i>`);
        if (release.assetCount > (release.assets || []).length)
          lines.push(
            `  <i>... و${release.assetCount - (release.assets || []).length} ملفًا آخر</i>`,
          );
      }
    }
    lines.push(
      `<i>آخر تحديث للتنزيلات: ${htmlEscape(devDate(downloads.fetchedAt))}</i>`,
    );
  }

  lines.push(
    "",
    "<b>📣 إشعار جماعي</b>",
    "<code>/notify</code> — اختيار جميع المستخدمين أو إصدار محدد",
    `<code>${htmlEscape("/notify all <النص>")}</code>`,
    `<code>${htmlEscape("/notify version <الإصدار> <النص>")}</code>`,
    "",
    `<i>إصدار Worker: ${htmlEscape(APP_VERSION)}</i>`,
    "",
    "<i>المسجلة = تثبيتات ظهرت خلال 365 يومًا. «الجديدة» تعتمد على أول ظهور مسجّل؛ إذا بدأ التتبع حديثًا فقد يظهر الجميع كجديد. التثبيت = معرّف تخزين فريد، وليس بالضرورة شخصًا.</i>",
  );
  await replyDevLines(env, chatId, lines, { parse_mode: "HTML" });
  await postDeveloperSummary(env, stats).catch(() => {});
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
    "⚠️ فك الربط سيوقف التنبيهات ولوحة الإحصائيات، ويحذف الملخص المخزّن لهذه المحادثة. لن يُحذف أي شيء من دفترك داخل التطبيق.\n\nهل تريد المتابعة؟",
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
  const chatId = String(
    callback?.message?.chat?.id || callback?.from?.id || "",
  );
  const fromId = String(callback?.from?.id || "");
  const messageId = callback?.message?.message_id;
  const raw = await env.KV.get(`link:${code}`);
  if (!raw) {
    await answerCallbackQuery(env, callback.id, "انتهت صلاحية طلب الربط");
    await editMessage(
      env,
      chatId,
      messageId,
      "⌛ انتهت صلاحية طلب الربط. أنشئ كودًا جديدًا من التطبيق.",
    );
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
    "✅ تم تأكيد ربط دفتر الديون بهذه المحادثة.\n\nارجع إلى التطبيق وراجع اسم الحساب ثم اضغط «تأكيد الربط» لإكمال الربط.\nإذا لم يظهر زر التأكيد، أغلق شاشة تيليجرام وافتح التطبيق من قائمة التطبيقات.";
  const edited = await editMessage(env, chatId, messageId, text);
  if (!edited) await reply(env, chatId, text);
};

const handleCallbackQuery = async (env, callback) => {
  const chatId = String(
    callback?.message?.chat?.id || callback?.from?.id || "",
  );
  const data = String(callback?.data || "");
  if (!chatId) return;
  if (data.startsWith("notify:")) {
    await handleNotifyCallback(env, callback);
    return;
  }
  if (
    callback?.message?.chat?.type &&
    callback.message.chat.type !== "private"
  ) {
    await answerCallbackQuery(
      env,
      callback.id,
      "هذا الإجراء متاح في المحادثة الخاصة فقط",
    );
    return;
  }
  const devReply = data.match(/^devreply:([A-Za-z0-9-]{1,64})$/);
  if (devReply) {
    await handleDeveloperReplyRequest(env, callback, devReply[1]);
    return;
  }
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

const miniAppViewer = async (request, env, { beta = false } = {}) => {
  const initData = request.headers.get("x-telegram-init-data") || "";
  let auth;
  try {
    auth = await validateTelegramInitData(initData, env.BOT_TOKEN);
  } catch (error) {
    if (error instanceof MiniAppAuthError)
      throw new HttpError(error.message, error.status, error.code);
    throw error;
  }
  if (beta && !betaAllowed(env, auth.userId))
    throw new HttpError(
      "لوحة بيتا متاحة للمختبِرين المسجلين فقط.",
      403,
      "beta_not_allowed",
    );
  const linked = await linkedDeviceForChat(env, auth.userId);
  if (!linked)
    throw new HttpError(
      "هذه المحادثة غير مرتبطة بتطبيق دفتر الديون. اربطها أولًا من التطبيق.",
      403,
      "not_linked",
    );
  return { auth, device: linked.device };
};

const miniAppSummaryKey = (env, chatId, beta = false) =>
  beta
    ? betaKey(env, `miniapp-summary:${chatId}`)
    : `miniapp-summary:${chatId}`;

const miniAppSummaryNumber = (value, { min = -1e15, max = 1e15 } = {}) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.min(max, Math.max(min, number));
};

const miniAppSummaryCount = (value) =>
  Math.max(0, Math.min(1e9, Math.floor(miniAppSummaryNumber(value))));

const miniAppSummaryText = (value, max = 80) =>
  String(value == null ? "" : value).slice(0, max);

const sanitizeMiniAppSummary = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new HttpError("ملخص اللوحة غير صالح.", 400, "invalid_summary");
  if (input.format !== MINIAPP_SUMMARY_FORMAT)
    throw new HttpError("ملخص اللوحة غير صالح.", 400, "invalid_summary");
  const counts =
    input.counts && typeof input.counts === "object" ? input.counts : {};
  const totals =
    input.totals && typeof input.totals === "object" ? input.totals : {};
  const activity =
    input.activity && typeof input.activity === "object" ? input.activity : {};
  const backup =
    input.backup && typeof input.backup === "object" ? input.backup : {};
  const notifications =
    input.notifications && typeof input.notifications === "object"
      ? input.notifications
      : {};
  const backupStatus = ["linked", "not_linked", "unknown", "error"].includes(
    String(backup.status || ""),
  )
    ? String(backup.status)
    : "unknown";
  return {
    format: MINIAPP_SUMMARY_FORMAT,
    version: MINIAPP_SUMMARY_VERSION,
    generatedAt:
      miniAppSummaryText(input.generatedAt, 40) || new Date().toISOString(),
    appVersion: miniAppSummaryText(input.appVersion, 40),
    currency: miniAppSummaryText(input.currency, 8).toUpperCase(),
    counts: {
      contacts: miniAppSummaryCount(counts.contacts),
      debts: miniAppSummaryCount(counts.debts),
      openDebts: miniAppSummaryCount(counts.openDebts),
      settledDebts: miniAppSummaryCount(counts.settledDebts),
      overdueDebts: miniAppSummaryCount(counts.overdueDebts),
      dueSoonDebts: miniAppSummaryCount(counts.dueSoonDebts),
      payments: miniAppSummaryCount(counts.payments),
    },
    totals: {
      owedToMe: miniAppSummaryNumber(totals.owedToMe),
      owedByMe: miniAppSummaryNumber(totals.owedByMe),
      net: miniAppSummaryNumber(totals.net),
      paymentsIn: miniAppSummaryNumber(totals.paymentsIn),
      paymentsOut: miniAppSummaryNumber(totals.paymentsOut),
      volume: miniAppSummaryNumber(totals.volume),
    },
    activity: {
      lastDebtAt: miniAppSummaryText(activity.lastDebtAt, 40),
      lastPaymentAt: miniAppSummaryText(activity.lastPaymentAt, 40),
    },
    backup: {
      provider: "dropbox",
      lastBackupAt: miniAppSummaryText(backup.lastBackupAt, 40),
      status: backupStatus,
    },
    notifications: {
      enabled: Boolean(notifications.enabled),
    },
  };
};

const miniAppViewerPayload = (viewer, beta) => ({
  name:
    [viewer.auth.user.firstName, viewer.auth.user.lastName]
      .filter(Boolean)
      .join(" ") ||
    viewer.auth.user.username ||
    viewer.auth.userId,
  userId: viewer.auth.userId,
  languageCode: viewer.auth.user.languageCode,
  beta,
});

const handleMiniAppSummary = async (request, env, { beta = false } = {}) => {
  const viewer = await miniAppViewer(request, env, { beta });
  const announcements = await readAnnouncements(env, {
    mode: "all",
    limit: 3,
  }).catch(() => []);
  const store = beta ? betaStore(env) : env.KV;
  const raw = await store.get(miniAppSummaryKey(env, viewer.auth.userId, beta));
  if (raw) {
    try {
      const summary = sanitizeMiniAppSummary(JSON.parse(raw));
      return ok(
        {
          viewer: miniAppViewerPayload(viewer, beta),
          summary,
          data: null,
          announcements,
        },
        env,
      );
    } catch (error) {}
  }
  return ok(
    {
      viewer: miniAppViewerPayload(viewer, beta),
      summary: null,
      data: null,
      needsSummary: true,
      announcements,
    },
    env,
  );
};

const uploadMiniAppSummary = async (request, env, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  if (!device.chatId)
    throw new HttpError("أعد ربط محادثة تيليجرام أولًا.", 409, "not_linked");
  await rateLimit(env, request, "miniapp-summary", 30, 60);
  const text = await request.text();
  if (text.length > MINIAPP_SUMMARY_MAX_BYTES)
    throw new HttpError("ملخص اللوحة أكبر من الحد المسموح.", 413);
  let body;
  try {
    body = JSON.parse(text);
  } catch (error) {
    throw new HttpError("ملخص اللوحة غير صالح.", 400, "invalid_summary");
  }
  const summary = sanitizeMiniAppSummary(body?.summary || body);
  const store = beta ? betaStore(env) : env.KV;
  await store.put(
    miniAppSummaryKey(env, device.chatId, beta),
    JSON.stringify(summary),
    { expirationTtl: MINIAPP_SUMMARY_TTL_SECONDS },
  );
  return ok({ summary, updatedAt: summary.generatedAt }, env);
};

const storeMessage = async (
  env,
  chatId,
  message,
  kind,
  caption,
  { store = env.KV, prefix = "", telegramChatId = "" } = {},
) => {
  const document = message.document || {};
  const messageId = String(message.message_id || "");
  if (!messageId || !document.file_id) return null;
  const entry = {
    messageId,
    chatId: String(chatId),
    kind: kind || "database",
    fileId: document.file_id,
    fileName: document.file_name || "",
    size: Number(document.file_size || 0),
    date: String(message.date || Math.floor(Date.now() / 1000)),
    caption: caption || message.caption || "",
    telegramChatId: String(telegramChatId || chatId),
  };
  await store.put(
    `${prefix}msg:${entry.chatId}:${entry.messageId}`,
    JSON.stringify(entry),
  );
  return entry;
};

const deviceFromRequest = async (request, env) => {
  const header = request.headers.get("authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1] || "";
  if (!token) throw new HttpError("مطلوب ربط الحساب أولًا.", 401);
  const raw = await env.KV.get(`device:${token}`);
  if (raw) {
    const device = JSON.parse(raw);
    if (device.expiresAt && Number(device.expiresAt) < Date.now()) {
      await env.KV.delete(`device:${token}`);
      if (device.chatId) await env.KV.delete(`chat:${device.chatId}:${token}`);
      throw new HttpError("انتهت صلاحية جلسة الربط. أعد الربط.", 401);
    }
    return { token, ...device };
  }
  const sessionHash = await sha256Hex(token);
  const sessionRaw = await env.KV.get(
    `${ACCOUNT_SESSION_PREFIX}${sessionHash}`,
  );
  if (!sessionRaw) throw new HttpError("جلسة الربط غير صالحة. أعد الربط.", 401);
  const session = JSON.parse(sessionRaw);
  if (session.expiresAt && Number(session.expiresAt) < Date.now()) {
    await env.KV.delete(`${ACCOUNT_SESSION_PREFIX}${sessionHash}`);
    throw new HttpError("انتهت صلاحية جلسة الحساب. سجّل الدخول مجددًا.", 401);
  }
  let chatId = String(session.chatId || "");
  if (!chatId) {
    const linked = await linkedDeviceForChat(env, session.userId).catch(
      () => null,
    );
    chatId = String(linked?.device?.chatId || "");
    if (chatId) session.chatId = chatId;
  }
  await env.KV.put(
    `${ACCOUNT_SESSION_PREFIX}${sessionHash}`,
    JSON.stringify({ ...session, lastSeenAt: Date.now() }),
    { expirationTtl: ACCOUNT_SESSION_TTL_SECONDS },
  );
  return {
    token,
    chatId,
    userId: String(session.userId || ""),
    accountId: String(session.userId || ""),
    accountSession: true,
    expiresAt: Number(session.expiresAt) || 0,
  };
};

const handleWebhook = async (request, env) => {
  const secret = request.headers.get("x-telegram-bot-api-secret-token");
  if (
    !env.TELEGRAM_WEBHOOK_SECRET ||
    !safeEqual(secret, env.TELEGRAM_WEBHOOK_SECRET)
  )
    return new Response("forbidden", { status: 403 });
  const update = await request.json().catch(() => null);
  const updateId = String(update?.update_id ?? "");
  if (updateId) {
    const dedupeKey = `seen:update:${updateId}`;
    if (await env.KV.get(dedupeKey).catch(() => null))
      return new Response("ok");
    await env.KV.put(dedupeKey, "1", { expirationTtl: 120 }).catch(() => {});
  }
  const callback = update?.callback_query;
  if (callback?.from?.id) {
    await handleCallbackQuery(env, callback);
    return new Response("ok");
  }
  const message = update?.message || update?.channel_post;
  if (!message?.chat || message.chat.type !== "private")
    return new Response("ok");
  // Any inbound message means the user can receive messages again.
  if (await chatUnreachable(env, message.chat.id))
    await env.KV.delete(blockedKey(message.chat.id)).catch(() => {});
  const text = String(message.text || "");
  const start = text.match(
    /^\/start(?:@[A-Za-z0-9_]+)?(?:\s+([A-Za-z0-9]+))?\s*$/i,
  );
  if (start) {
    const code = String(start[1] || "").toUpperCase();
    if (code && chatThrottled(message.chat.id, "start-code", 5, 60000)) {
      await reply(
        env,
        message.chat.id,
        "محاولات ربط كثيرة. انتظر دقيقة ثم أعد المحاولة.",
      );
      return new Response("ok");
    }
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
          await ensureCallbackUpdates(env);
          await reply(
            env,
            chatId,
            [
              "🔐 طلب ربط دفتر الديون",
              "",
              `الكود: ${code}`,
              `الحساب: ${account}`,
              `الجهاز: ${[link.platform, link.appVersion].filter(Boolean).join(" · ") || "غير معروف"}`,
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
  if (text.startsWith("/")) {
    const pendingReply = await readDevReplyPending(
      env,
      String(message.chat.id),
    );
    if (pendingReply)
      await env.KV.delete(devReplyPendingKey(String(message.chat.id)));
  }
  if (text.startsWith("/") && isDeveloperChat(env, message))
    await clearNotifyPending(env, String(message.chat.id));
  if (!text.startsWith("/")) {
    if (await handleDeveloperReplyText(env, message)) return new Response("ok");
    if (await handleNotifyText(env, message)) return new Response("ok");
  }
  const command = text
    .match(
      /^\/(stats|help|app|status|settings|privacy|unlink|dev|beta|notify|link|start)(?:@[A-Za-z0-9_]+)?(?:\s+[\s\S]*)?$/i,
    )?.[1]
    ?.toLowerCase();
  const chatId = String(message.chat.id);
  if (command && command !== "start" && command !== "notify") {
    if (chatThrottled(chatId, "command", 20, 60000)) {
      await reply(env, chatId, "طلبات كثيرة. انتظر دقيقة ثم أعد المحاولة.");
      return new Response("ok");
    }
  }
  if (!command && text.startsWith("/")) {
    await reply(env, chatId, "الأمر غير معروف. اكتب /help لعرض الأوامر.");
    return new Response("ok");
  }
  if (command === "stats") await handleStatsCommand(env, message);
  if (command === "app")
    await handleAppCommand(env, message, new URL(request.url).origin);
  if (command === "status") await handleStatusCommand(env, message);
  if (command === "settings") await handleSettingsCommand(env, message);
  if (command === "link") await handleLinkCommand(env, message);
  if (command === "privacy") await handlePrivacyCommand(env, message);
  if (command === "unlink") await handleUnlinkCommand(env, message);
  if (command === "dev") await handleDevCommand(env, message);
  if (command === "notify")
    await handleNotifyCommand(
      env,
      message,
      text.replace(/^\/notify(?:@[A-Za-z0-9_]+)?\s*/i, ""),
    );
  if (command === "beta")
    await handleBetaCommand(env, message, new URL(request.url).origin);
  if (command === "help") await reply(env, chatId, helpText(env, chatId));
  const kind = messageKind(message);
  if (kind) {
    const size = Number(message.document?.file_size || 0);
    await reply(
      env,
      message.chat.id,
      kind === "database"
        ? "لا ترسل قاعدة البيانات إلى تيليجرام. النسخ والمزامنة تتم عبر Dropbox من داخل التطبيق، واستقبل الإشعارات هنا."
        : size > 256 * 1024
          ? "ملف الإحصائيات أكبر من الحد المسموح. صغّره أو استخدم /stats لملخص التطبيق."
          : "لم يعد رفع الإحصائيات عبر تيليجرام مطلوبًا. أرسل /stats لعرض ملخص التطبيق.",
    );
  }
  return new Response("ok");
};

const linkStart = async (request, env) => {
  await rateLimit(env, request, "link-start", 10, 60);
  await ensureCallbackUpdates(env);
  const username = String(env.BOT_USERNAME || "").replace(/^@+/, "");
  if (!username) throw new HttpError("BOT_USERNAME غير مضبوط.", 500);
  const body = await request.json().catch(() => null);
  const clientSecret = String(body?.clientSecret || "").trim();
  if (clientSecret && !/^[A-Za-z0-9_-]{16,128}$/.test(clientSecret))
    throw new HttpError("سر العميل غير صالح.", 400, "invalid_secret");
  const code = randomCode(8);
  const record = { createdAt: Date.now() };
  if (clientSecret) record.clientSecretHash = await sha256Hex(clientSecret);
  if (body?.platform) record.platform = String(body.platform).slice(0, 32);
  if (body?.appVersion)
    record.appVersion = String(body.appVersion).slice(0, 40);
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
  await rateLimit(env, request, "link-miniapp", 30, 60);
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
  if (link.pending && String(link.pending.chatId) !== String(auth.userId))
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
  await rateLimit(env, request, "link-reject", 30, 60);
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
  await rateLimit(env, request, "link-cancel", 30, 60);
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
      throw new HttpError("تم تأكيد الربط بالفعل ولا يمكن إلغاؤه من هنا.", 409);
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

const LOOPBACK_ORIGIN_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "[::1]",
]);

const isLoopbackOrigin = (request) => {
  const origin = String(request.headers.get("origin") || "").trim();
  if (!origin) return false;
  try {
    return LOOPBACK_ORIGIN_HOSTS.has(new URL(origin).hostname.toLowerCase());
  } catch (error) {
    return false;
  }
};

const recordInstall = async (request, env) => {
  if (isLoopbackOrigin(request))
    return ok({ recorded: false, ignored: "loopback" }, env);
  const body = await request.json().catch(() => null);
  const installId = String(body?.installId || "").trim();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(installId))
    throw new HttpError("معرّف التثبيت غير صالح.", 400, "invalid_install");
  const environment = String(body?.environment || "")
    .trim()
    .toLowerCase();
  if (!INSTALL_ENVIRONMENTS.has(environment))
    throw new HttpError("بيئة التثبيت غير صالحة.", 400, "invalid_environment");
  const channel =
    String(body?.channel || "stable")
      .trim()
      .toLowerCase() === "beta"
      ? "beta"
      : "stable";
  const now = Date.now();
  const installKey = `install:${installId}`;
  const legacyKey = `install:${environment}:${installId}`;
  const existing =
    (await env.KV.get(installKey)) || (await env.KV.get(legacyKey));
  let firstSeen = now;
  let previousRecord = null;
  if (existing) {
    try {
      previousRecord = JSON.parse(existing);
      firstSeen = Number(previousRecord.firstSeen) || now;
    } catch (error) {}
  }
  const previousVersion = String(previousRecord?.version || "");
  const incomingChatId = /^\d{1,32}$/.test(String(body?.chatId || ""))
    ? String(body.chatId)
    : "";
  const record = {
    environment,
    channel,
    distribution: String(body?.distribution || "").slice(0, 24),
    packageType: String(body?.packageType || "").slice(0, 24),
    platform: String(body?.platform || "").slice(0, 24),
    arch: String(body?.arch || "").slice(0, 24),
    version: String(body?.version || "").slice(0, 32),
    chatId: incomingChatId || String(previousRecord?.chatId || ""),
    versionCode: Math.max(0, Number(body?.versionCode) || 0),
    buildId: String(body?.buildId || "").slice(0, 96),
    identitySource: String(body?.identitySource || "").slice(0, 24),
    locale: String(body?.locale || "").slice(0, 8),
    firstSeen,
    lastSeen: now,
  };
  await env.KV.put(installKey, JSON.stringify(record), {
    expirationTtl: INSTALL_TTL_SECONDS,
  });
  if (record.chatId)
    await env.KV.put(
      installChatKey(record.chatId),
      JSON.stringify({ key: installKey, lastSeen: now }),
      { expirationTtl: INSTALL_TTL_SECONDS },
    );
  await env.KV.put(`active:${installId}`, "1", {
    expirationTtl: 30 * 24 * 60 * 60,
  });
  if (!previousRecord || !previousVersion || previousVersion !== record.version)
    await recordDeveloperEvent(env, {
      type: previousRecord && previousVersion ? "app.update" : "app.install",
      installId,
      chatId: record.chatId,
      environment: record.environment,
      channel: record.channel,
      distribution: record.distribution,
      packageType: record.packageType,
      platform: record.platform,
      arch: record.arch,
      version: record.version,
      previousVersion,
      versionCode: record.versionCode,
      buildId: record.buildId,
      locale: record.locale,
    }).catch(() => {});
  return ok({ recorded: true }, env);
};

const recordDeveloperEventRequest = async (request, env) => {
  await rateLimit(env, request, "developer-event", 60, 60);
  const body = await request.json().catch(() => null);
  const event = cleanDeveloperEvent(body);
  if (!event) throw new HttpError("حدث المطور غير صالح.", 400, "invalid_event");
  await recordDeveloperEvent(env, event);
  return ok({ recorded: true }, env);
};

const recordErrorLogRequest = async (request, env) => {
  await rateLimit(env, request, "developer-error-log", 10, 60);
  await rateLimitGlobal(env, "developer-error-log", 60, 60);
  const body = await request.json().catch(() => null);
  const log = cleanErrorLogText(body?.log);
  if (!log.trim())
    throw new HttpError("سجل الأخطاء فارغ أو غير صالح.", 400, "invalid_log");
  const target = developerErrorsChatId(env);
  if (!target)
    throw new HttpError(
      "قناة سجلات الأخطاء غير مهيأة.",
      503,
      "errors_channel_missing",
    );
  const at = new Date();
  const fileName = `daftar-errors-${at.toISOString().replace(/[:.]/g, "-")}.txt`;
  const meta = [
    "Daftar al-Duyun error log",
    `Generated: ${at.toISOString()}`,
    `App: ${developerText(body?.appVersion, 40) || "unknown"}`,
    `Platform: ${developerText(body?.platform, 32) || "unknown"}`,
    `Locale: ${developerText(body?.locale, 12) || "unknown"}`,
  ].join("\n");
  const file = new Blob([`${meta}\n\n${log}`], {
    type: "text/plain;charset=utf-8",
  });
  const message = await sendDocument(
    env,
    target,
    file,
    fileName,
    "سجل أخطاء دفتر الديون",
  );
  return ok({ sent: true, messageId: message?.message_id || 0 }, env);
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

const linkStatus = async (request, env) => {
  await rateLimit(env, request, "link-status", 120, 60);
  const url = new URL(request.url);
  const code = String(url.searchParams.get("code") || "")
    .trim()
    .toUpperCase();
  if (!code) throw new HttpError("أدخل كود الربط.", 400);
  const raw = await env.KV.get(`link:${code}`);
  if (!raw) return ok({ linked: false }, env);
  const link = JSON.parse(raw);
  if (link.clientSecretHash) {
    const provided = String(url.searchParams.get("secret") || "").trim();
    if (
      !provided ||
      !safeEqual(await sha256Hex(provided), link.clientSecretHash)
    )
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
    const storedDevice = await env.KV.get(`device:${link.deviceToken}`);
    if (!storedDevice) {
      await env.KV.delete(`link:${code}`);
      return ok({ linked: false, revoked: true }, env);
    }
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
    platform: String(link.platform || "").slice(0, 32),
    appVersion: String(link.appVersion || "").slice(0, 40),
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
  await recordDeveloperEvent(env, {
    type: "telegram.link",
    chatId: device.chatId,
    userId: device.userId,
    firstName: device.firstName,
    lastName: device.lastName,
    username: device.username,
    platform: link.platform || "",
    version: link.appVersion || "",
  }).catch(() => {});
  if (!link.notified) {
    await reply(
      env,
      device.chatId,
      "✅ تم ربط دفتر الديون بهذه المحادثة بنجاح. يمكنك الآن استلام التنبيهات وفتح لوحة الإحصائيات بأمر /app.",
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

const devicePublicId = async (token) =>
  (await sha256Hex(String(token || ""))).slice(0, 12);

const devicesPayload = async (env, device) => {
  const currentId = await devicePublicId(device.token);
  const devices = await chatDevices(env, device.chatId);
  return Promise.all(
    devices.map(async (item) => {
      const id = await devicePublicId(item.token);
      const record = item.device || {};
      return {
        id,
        platform: String(record.platform || ""),
        appVersion: String(record.appVersion || ""),
        linkedAt: Number(record.linkedAt) || 0,
        current: id === currentId,
      };
    }),
  );
};

const listDevices = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  return ok({ devices: await devicesPayload(env, device) }, env);
};

const revokeDevice = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  const body = await request.json().catch(() => null);
  const id = String(body?.id || "")
    .trim()
    .toLowerCase();
  if (!/^[a-f0-9]{6,32}$/.test(id))
    throw new HttpError("معرّف الجهاز غير صالح.", 400, "invalid_device_id");
  const currentId = await devicePublicId(device.token);
  if (id === currentId)
    throw new HttpError(
      "لا يمكن إلغاء الجهاز الحالي من داخله. استخدم إلغاء الربط.",
      400,
      "cannot_revoke_current",
    );
  const devices = await chatDevices(env, device.chatId);
  for (const item of devices) {
    if ((await devicePublicId(item.token)) !== id) continue;
    await env.KV.delete(`device:${item.token}`);
    await env.KV.delete(`chat:${device.chatId}:${item.token}`);
    return ok({ revoked: true, id }, env);
  }
  throw new HttpError("الجهاز غير موجود.", 404, "device_not_found");
};

const me = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  return ok({ chat: chatPayload(device) }, env);
};

const status = async (request, env, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const [database, stats] = await Promise.all([
    latestEntry(env, device.chatId, "database", beta),
    latestEntry(env, device.chatId, "stats", beta),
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
      beta,
      chat: chatPayload(device),
      database: payload(database),
      stats: payload(stats),
    },
    env,
  );
};

const snapshotFromEntry = (entry, beta = false) =>
  entry
    ? {
        id: 0,
        chatId: String(entry.chatId || ""),
        messageId: String(entry.messageId || ""),
        kind: String(entry.kind || "database"),
        fileId: String(entry.fileId || ""),
        fileName: String(entry.fileName || ""),
        size: Number(entry.size || 0),
        sha256: "",
        schemaVersion: 1,
        appVersion: "",
        deviceId: "",
        channel: snapshotChannel(beta),
        telegramChatId: String(entry.telegramChatId || ""),
        createdAt: entryTimestamp(entry),
        updatedAt: entryTimestamp(entry),
      }
    : null;

const uploadCloudSnapshot = async (request, env, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const form = await request.formData();
  const file = form.get("file") || form.get("document");
  if (!file || typeof file === "string")
    throw new HttpError("أرفق لقطة كاملة من دفتر الديون.", 400);
  if (Number(file.size || 0) > MAX_BACKUP_BYTES)
    throw new HttpError(
      "اللقطة الكاملة أكبر من الحد المسموح (8 ميجابايت).",
      413,
      "snapshot_too_large",
    );
  const buffer = await file.arrayBuffer();
  const computedSha256 = await sha256HexBytes(buffer);
  const providedSha256 = String(form.get("sha256") || "")
    .trim()
    .toLowerCase();
  if (providedSha256 && providedSha256 !== computedSha256)
    throw new HttpError(
      "بصمة اللقطة غير مطابقة.",
      400,
      "snapshot_checksum_mismatch",
    );
  const schemaVersion = Number(form.get("schemaVersion")) || 1;
  const appVersion = String(form.get("appVersion") || "").slice(0, 32);
  const deviceId = String(form.get("deviceId") || "").slice(0, 64);
  const revision = Math.max(0, Number(form.get("revision")) || 0);
  const baseRevision = Math.max(0, Number(form.get("baseRevision")) || 0);
  await assertBackupHead(env, {
    chatId: device.chatId,
    beta,
    revision,
    baseRevision,
    deviceId,
  });
  const fileName = String(
    form.get("fileName") || file.name || "daftar-al-duyun-full.json",
  );
  const caption = archiveCaption({
    device,
    kind: "database",
    fileName,
    size: file.size,
    title: form.get("caption"),
    appVersion,
    schemaVersion,
    deviceId,
    sha256: computedSha256,
  });
  const storageChatId = backupStorageChatId(env, device.chatId);
  const message = await sendDocument(
    env,
    storageChatId,
    file,
    fileName,
    caption,
  );
  const entry = await storeMessage(
    env,
    device.chatId,
    message,
    "database",
    caption,
    {
      ...(beta ? { store: betaStore(env), prefix: betaPrefix(env, "") } : {}),
      telegramChatId: storageChatId,
    },
  );
  if (entry) entry.size = Number(file.size || 0);
  const snapshot = await recordCloudSnapshot(env, {
    chatId: device.chatId,
    entry,
    schemaVersion,
    appVersion,
    deviceId,
    sha256: computedSha256,
    channel: snapshotChannel(beta),
  });
  if (revision > 0) {
    const headStore = beta ? betaStore(env) : env.KV;
    await headStore.put(
      backupHeadKey(env, device.chatId, beta),
      JSON.stringify({
        revision,
        baseRevision,
        deviceId,
        messageId: String(message.message_id || ""),
        fileName,
        updatedAt: Date.now(),
      }),
      { expirationTtl: 365 * 24 * 60 * 60 },
    );
  }
  return ok(
    {
      snapshot: snapshot || snapshotFromEntry(entry, beta),
      backup: entry,
      storage: cloudDb(env) ? "d1" : "kv",
      sha256: computedSha256,
    },
    env,
  );
};

const cloudSnapshotList = async (request, env, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const rows = await listCloudSnapshots(env, device.chatId, { beta });
  if (rows.length) return ok({ snapshots: rows, storage: "d1" }, env);
  const latest = await latestEntry(env, device.chatId, "database", beta);
  if (latest)
    return ok(
      {
        snapshots: [snapshotFromEntry(latest, beta)],
        storage: "kv",
      },
      env,
    );
  return ok({ snapshots: [], storage: cloudDb(env) ? "d1" : "kv" }, env);
};

const cloudSnapshotLatest = async (request, env, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const row = await latestCloudSnapshot(env, device.chatId, { beta });
  if (row) return ok({ snapshot: row, storage: "d1" }, env);
  const entry = await latestEntry(env, device.chatId, "database", beta);
  return ok(
    {
      snapshot: snapshotFromEntry(entry, beta),
      storage: "kv",
    },
    env,
  );
};

const backupHeadKey = (env, chatId, beta = false) =>
  beta ? betaKey(env, `head:${chatId}`) : `head:${chatId}`;

const readBackupHead = async (env, chatId, beta = false) => {
  const store = beta ? betaStore(env) : env.KV;
  const raw = await store.get(backupHeadKey(env, chatId, beta));
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
};

const assertBackupHead = async (
  env,
  { chatId, beta, revision, baseRevision = 0, deviceId, force = false },
) => {
  if (!revision || force) return null;
  const head = await readBackupHead(env, chatId, beta);
  if (!head) return null;
  if (Number(head.revision) > Number(revision))
    throw new HttpError(
      "هذه النسخة أقدم من آخر نسخة محفوظة. زامن التغييرات أولًا ثم أعد المحاولة.",
      409,
      "backup_conflict",
    );
  if (head.deviceId && deviceId && String(head.deviceId) !== String(deviceId)) {
    if (Number(head.revision) === Number(revision))
      throw new HttpError(
        "جهاز آخر رفع نفس الإصدار. اسحب التغييرات الجديدة ثم أعد المحاولة.",
        409,
        "backup_device_conflict",
      );
    if (Number(baseRevision) < Number(head.revision))
      throw new HttpError(
        "هذه النسخة لم تسحب آخر نسخة من الجهاز الآخر. زامن أولًا ثم أعد المحاولة.",
        409,
        "backup_conflict",
      );
  }
  return head;
};

const uploadBackup = async (request, env, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const form = await request.formData();
  const kind =
    String(form.get("kind") || "database") === "stats" ? "stats" : "database";
  if (kind === "database")
    throw new HttpError(
      "النسخ الاحتياطي عبر تيليجرام غير مدعوم. استخدم Dropbox للنسخ والمزامنة.",
      410,
      "backup_disabled",
    );
  const file = form.get("file") || form.get("document");
  if (!file || typeof file === "string")
    throw new HttpError("أرفق ملف النسخة الاحتياطية.", 400);
  if (Number(file.size || 0) > MAX_BACKUP_BYTES)
    throw new HttpError(
      "النسخة الاحتياطية أكبر من الحد المسموح (8 ميجابايت).",
      413,
      "backup_too_large",
    );
  const revision = Math.max(0, Number(form.get("revision")) || 0);
  const baseRevision = Math.max(0, Number(form.get("baseRevision")) || 0);
  const deviceId = String(form.get("deviceId") || "").slice(0, 64);
  const force = String(form.get("force") || "") === "1";
  const head = await assertBackupHead(env, {
    chatId: device.chatId,
    beta,
    revision: kind === "database" ? revision : 0,
    baseRevision,
    deviceId,
    force,
  });
  const fileName = String(
    form.get("fileName") || file.name || `daftar-al-duyun-${kind}.json`,
  );
  const statsField = form.get("stats");
  let statsSnapshot = null;
  if (
    statsField &&
    typeof statsField === "string" &&
    statsField.length <= 1024 * 1024
  ) {
    try {
      const parsed = JSON.parse(statsField);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        statsSnapshot = parsed;
    } catch (error) {}
  }
  const caption = archiveCaption({
    device,
    kind,
    fileName,
    size: file.size,
    title: form.get("caption"),
  });
  const storageChatId = backupStorageChatId(env, device.chatId);
  const message = await sendDocument(
    env,
    storageChatId,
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
    {
      ...(beta ? { store: betaStore(env), prefix: betaPrefix(env, "") } : {}),
      telegramChatId: storageChatId,
    },
  );
  if (statsSnapshot) {
    const statsStore = beta ? betaStore(env) : env.KV;
    const statsKey = beta
      ? betaKey(env, `stats:${device.chatId}`)
      : `stats:${device.chatId}`;
    try {
      await statsStore.put(
        statsKey,
        JSON.stringify({
          ...statsSnapshot,
          source: {
            ...(statsSnapshot.source || {}),
            messageId: String(message.message_id || ""),
            fileName,
            date: String(message.date || ""),
          },
        }),
        { expirationTtl: 365 * 24 * 60 * 60 },
      );
    } catch (error) {}
  }
  if (kind === "database" && revision > 0) {
    const headStore = beta ? betaStore(env) : env.KV;
    await headStore.put(
      backupHeadKey(env, device.chatId, beta),
      JSON.stringify({
        revision,
        baseRevision,
        deviceId,
        messageId: String(message.message_id || ""),
        fileName,
        updatedAt: Date.now(),
      }),
      { expirationTtl: 365 * 24 * 60 * 60 },
    );
  }
  return ok(
    {
      backup,
      messageId: String(message.message_id || ""),
      fileId: message.document?.file_id || "",
      revision: kind === "database" ? revision : 0,
      head: head || null,
    },
    env,
  );
};

const listBackups = async (request, env, url, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const kind = String(url.searchParams.get("kind") || "").trim();
  const store = beta ? betaStore(env) : env.KV;
  const prefix = beta
    ? betaPrefix(env, `msg:${device.chatId}:`)
    : `msg:${device.chatId}:`;
  const entries = [];
  let cursor;
  do {
    const options = { prefix, limit: 1000 };
    if (cursor) options.cursor = cursor;
    const page = await store.list(options);
    for (const key of page.keys) {
      const raw = await store.get(key.name);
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

const downloadBackup = async (
  request,
  env,
  messageId,
  { beta = false } = {},
) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const store = beta ? betaStore(env) : env.KV;
  const key = beta
    ? betaKey(env, `msg:${device.chatId}:${messageId}`)
    : `msg:${device.chatId}:${messageId}`;
  const raw = await store.get(key);
  if (!raw) throw new HttpError("النسخة غير موجودة.", 404);
  const entry = JSON.parse(raw);
  const file = await tg(env, "getFile", { file_id: entry.fileId });
  if (Number(file.file_size || 0) > MAX_BACKUP_BYTES)
    throw new HttpError(
      "النسخة الاحتياطية أكبر من الحد المسموح.",
      413,
      "backup_too_large",
    );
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

const deleteBackup = async (request, env, messageId, { beta = false } = {}) => {
  const device = await deviceFromRequest(request, env);
  if (beta) requireBetaAccess(env, device);
  const id = Number(messageId);
  if (!Number.isFinite(id) || id <= 0)
    throw new HttpError("رقم الرسالة غير صالح.", 400);
  const store = beta ? betaStore(env) : env.KV;
  const key = beta
    ? betaKey(env, `msg:${device.chatId}:${id}`)
    : `msg:${device.chatId}:${id}`;
  const raw = await store.get(key);
  if (!raw) {
    await deleteCloudSnapshot(env, device.chatId, id, { beta });
    return ok({ deleted: true }, env);
  }
  let entry;
  try {
    entry = JSON.parse(raw);
    await tg(env, "deleteMessage", {
      chat_id: entry.telegramChatId || device.chatId,
      message_id: id,
    });
  } catch (error) {
    if (!isMissingTelegramMessage(error)) throw error;
  }
  await store.delete(key);
  if (entry.kind === "database") {
    const statsKey = beta
      ? betaKey(env, `stats:${device.chatId}`)
      : `stats:${device.chatId}`;
    const statsRaw = await store.get(statsKey);
    if (statsRaw) {
      try {
        const stats = JSON.parse(statsRaw);
        if (String(stats?.source?.messageId || "") === String(id))
          await store.delete(statsKey);
      } catch (error) {}
    }
  }
  await deleteCloudSnapshot(env, device.chatId, id, { beta });
  return ok({ deleted: true }, env);
};

const unlink = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  if (!device.chatId) {
    await env.KV.delete(`device:${device.token}`);
    return ok({ unlinked: true, revoked: 1 }, env);
  }
  const revoked = await unlinkChat(env, device.chatId);
  return ok({ unlinked: true, revoked }, env);
};

const telegramLoginPage = async (request, env) => {
  const url = new URL(request.url);
  let state = String(url.searchParams.get("state") || "").trim();
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(state)) state = randomToken();
  const returnTo = allowedLoginReturn(env, url.searchParams.get("return"));
  if (!returnTo) return new Response("رابط العودة غير مسموح.", { status: 400 });
  await env.KV.put(
    `auth:state:${state}`,
    JSON.stringify({ returnTo, createdAt: Date.now() }),
    { expirationTtl: LOGIN_STATE_TTL_SECONDS },
  );
  return new Response(
    loginPageHtml({
      botUsername: env.BOT_USERNAME,
      state,
      returnTo,
    }),
    { status: 200, headers: HTML_HEADERS },
  );
};

const completeTelegramLogin = async (env, { state, user }) => {
  const cleanState = String(state || "").trim();
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(cleanState))
    throw new HttpError("جلسة تسجيل الدخول غير صالحة.", 400, "invalid_state");
  const stateRaw = await env.KV.get(`auth:state:${cleanState}`);
  if (!stateRaw)
    throw new HttpError(
      "انتهت جلسة تسجيل الدخول. أعد فتح الصفحة.",
      401,
      "expired_state",
    );
  let stateRecord;
  try {
    stateRecord = JSON.parse(stateRaw);
  } catch (error) {
    throw new HttpError("جلسة تسجيل الدخول غير صالحة.", 400);
  }
  let validated;
  try {
    validated = await validateTelegramLogin(user, env.BOT_TOKEN);
  } catch (error) {
    if (error instanceof TelegramLoginError)
      throw new HttpError(error.message, error.status, error.code);
    throw error;
  }
  const account = await saveAccount(env, validated);
  const code = randomToken();
  await env.KV.put(
    `auth:code:${await sha256Hex(code)}`,
    JSON.stringify({
      userId: account.id,
      account: accountPayload(account),
      returnTo: stateRecord.returnTo,
      expiresAt: Date.now() + LOGIN_CODE_TTL_SECONDS * 1000,
    }),
    { expirationTtl: LOGIN_CODE_TTL_SECONDS },
  );
  await env.KV.delete(`auth:state:${cleanState}`);
  return {
    redirect: appendLoginParams(stateRecord.returnTo, {
      code,
      state: cleanState,
    }),
    account: accountPayload(account),
  };
};

const telegramLogin = async (request, env) => {
  await rateLimit(env, request, "telegram-login", 12, 60);
  const body = await request.json().catch(() => null);
  const result = await completeTelegramLogin(env, {
    state: body?.state,
    user: body?.user,
  });
  return ok(result, env);
};

const telegramLoginCallback = async (request, env) => {
  await rateLimit(env, request, "telegram-login-callback", 20, 60);
  const url = new URL(request.url);
  const user = Object.fromEntries(url.searchParams.entries());
  const state = user.state;
  delete user.state;
  const result = await completeTelegramLogin(env, { state, user });
  return new Response(null, {
    status: 302,
    headers: {
      location: result.redirect,
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
    },
  });
};

const telegramLoginExchange = async (request, env) => {
  await rateLimit(env, request, "telegram-login-exchange", 20, 60);
  const body = await request.json().catch(() => null);
  const code = String(body?.code || "").trim();
  if (!/^[a-f0-9]{64}$/i.test(code))
    throw new HttpError("رمز تسجيل الدخول غير صالح.", 400, "invalid_code");
  const codeKey = `auth:code:${await sha256Hex(code)}`;
  const raw = await env.KV.get(codeKey);
  if (!raw)
    throw new HttpError(
      "رمز تسجيل الدخول غير صالح أو مستخدم مسبقًا.",
      401,
      "invalid_code",
    );
  await env.KV.delete(codeKey);
  let record;
  try {
    record = JSON.parse(raw);
  } catch (error) {
    throw new HttpError("رمز تسجيل الدخول غير صالح.", 401);
  }
  if (!record?.userId || Number(record.expiresAt) < Date.now())
    throw new HttpError("انتهت صلاحية تسجيل الدخول.", 401, "expired_code");
  const linked = await linkedDeviceForChat(env, record.userId).catch(
    () => null,
  );
  const token = randomToken();
  const expiresAt = Date.now() + ACCOUNT_SESSION_TTL_SECONDS * 1000;
  const session = {
    userId: String(record.userId),
    chatId: String(linked?.device?.chatId || ""),
    deviceId: String(body?.deviceId || "").slice(0, 64),
    platform: String(body?.platform || "").slice(0, 32),
    appVersion: String(body?.appVersion || "").slice(0, 32),
    createdAt: Date.now(),
    lastSeenAt: Date.now(),
    expiresAt,
  };
  await env.KV.put(
    `${ACCOUNT_SESSION_PREFIX}${await sha256Hex(token)}`,
    JSON.stringify(session),
    { expirationTtl: ACCOUNT_SESSION_TTL_SECONDS },
  );
  return ok(
    {
      token,
      expiresAt,
      account: accountPayload(record.account),
      linkedChat: Boolean(session.chatId),
      chat: linked?.device ? chatPayload(linked.device) : null,
      deviceToken: linked?.token || "",
    },
    env,
  );
};

const accountMe = async (request, env) => {
  const device = await deviceFromRequest(request, env);
  if (!device.accountSession && !device.accountId)
    throw new HttpError("جلسة الحساب غير صالحة.", 401);
  const account = await readAccount(env, device.accountId || device.userId);
  if (!account) throw new HttpError("الحساب غير موجود.", 404);
  const linked = device.chatId
    ? await linkedDeviceForChat(env, device.accountId || device.userId).catch(
        () => null,
      )
    : null;
  return ok(
    {
      account,
      linkedChat: Boolean(device.chatId),
      chat: linked?.device
        ? chatPayload(linked.device)
        : device.chatId
          ? chatPayload(device)
          : null,
    },
    env,
  );
};

const accountLogout = async (request, env) => {
  const header = request.headers.get("authorization") || "";
  const token = header.match(/^Bearer\s+(.+)$/i)?.[1] || "";
  if (token)
    await env.KV.delete(`${ACCOUNT_SESSION_PREFIX}${await sha256Hex(token)}`);
  return ok({ loggedOut: true }, env);
};

const handleRequest = async (request, env) => {
  const url = new URL(request.url);
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors(env) });
  try {
    if (
      (url.pathname === "/app" || url.pathname === "/app/") &&
      request.method === "GET"
    )
      return miniAppResponse(MINIAPP_HTML);
    if (
      (url.pathname === "/app-beta" || url.pathname === "/app-beta/") &&
      request.method === "GET"
    )
      return miniAppResponse(MINIAPP_BETA_HTML);
    if (url.pathname === "/auth/telegram" && request.method === "GET")
      return await telegramLoginPage(request, env);
    if (url.pathname === "/api/auth/telegram" && request.method === "POST")
      return await telegramLogin(request, env);
    if (
      url.pathname === "/api/auth/telegram/callback" &&
      request.method === "GET"
    )
      return await telegramLoginCallback(request, env);
    if (
      url.pathname === "/api/auth/telegram/exchange" &&
      request.method === "POST"
    )
      return await telegramLoginExchange(request, env);
    if (url.pathname === "/api/account/me" && request.method === "GET")
      return await accountMe(request, env);
    if (url.pathname === "/api/account/logout" && request.method === "POST")
      return await accountLogout(request, env);
    if (url.pathname === "/api/health")
      return ok(
        { service: "daftar-telegram-worker", version: APP_VERSION },
        env,
      );
    if (url.pathname === "/api/notifications" && request.method === "GET")
      return await listAnnouncements(request, env);
    if (url.pathname === "/api/miniapp/summary" && request.method === "GET")
      return await handleMiniAppSummary(request, env);
    if (url.pathname === "/api/miniapp/summary" && request.method === "POST")
      return await uploadMiniAppSummary(request, env);
    if (
      url.pathname === "/api/beta/miniapp/summary" &&
      request.method === "GET"
    )
      return await handleMiniAppSummary(request, env, { beta: true });
    if (
      url.pathname === "/api/beta/miniapp/summary" &&
      request.method === "POST"
    )
      return await uploadMiniAppSummary(request, env, { beta: true });
    if (
      url.pathname === "/api/beta/link/start" &&
      (request.method === "POST" || request.method === "GET")
    )
      return await linkStart(request, env);
    if (url.pathname === "/api/beta/link/status" && request.method === "GET")
      return await linkStatus(request, env);
    if (url.pathname === "/api/beta/link/cancel" && request.method === "POST")
      return await linkCancel(request, env);
    if (/^\/api\/beta\/backups?(\/|$)/.test(url.pathname))
      return fail(
        "النسخ الاحتياطي عبر تيليجرام غير مدعوم. استخدم Dropbox.",
        410,
        env,
        "backup_disabled",
      );
    if (url.pathname === "/telegram/webhook" && request.method === "POST")
      return await handleWebhook(request, env);
    if (
      url.pathname === "/api/link/start" &&
      (request.method === "POST" || request.method === "GET")
    )
      return await linkStart(request, env);
    if (url.pathname === "/api/link/status" && request.method === "GET")
      return await linkStatus(request, env);
    if (url.pathname === "/api/link/miniapp" && request.method === "POST")
      return await linkMiniApp(request, env);
    if (url.pathname === "/api/link/reject" && request.method === "POST")
      return await linkReject(request, env);
    if (url.pathname === "/api/link/cancel" && request.method === "POST")
      return await linkCancel(request, env);
    if (url.pathname === "/api/developer/event" && request.method === "POST")
      return await recordDeveloperEventRequest(request, env);
    if (
      url.pathname === "/api/developer/error-log" &&
      request.method === "POST"
    )
      return await recordErrorLogRequest(request, env);
    if (url.pathname === "/api/install" && request.method === "POST") {
      await rateLimit(env, request, "install", 60, 60);
      return await recordInstall(request, env);
    }
    if (url.pathname === "/api/setup" && request.method === "GET")
      return await setupWebhook(request, env, url);
    if (url.pathname === "/api/me" && request.method === "GET")
      return await me(request, env);
    if (url.pathname === "/api/status" && request.method === "GET")
      return await status(request, env);
    if (url.pathname === "/api/beta/status" && request.method === "GET")
      return await status(request, env, { beta: true });
    if (/^\/api\/(beta\/)?cloud\/v2(?:\/|$)/.test(url.pathname))
      return fail(
        "المزامنة والنسخ عبر تيليجرام غير مدعومين. استخدم Dropbox.",
        410,
        env,
        "backup_disabled",
      );
    if (/^\/api\/(beta\/)?backups(?:\/|$)/.test(url.pathname))
      return fail(
        "قائمة النسخ عبر تيليجرام غير مدعومة. استخدم Dropbox.",
        410,
        env,
        "backup_disabled",
      );
    if (/^\/api\/(beta\/)?backup(?:\/|$)/.test(url.pathname)) {
      if (url.pathname === "/api/backup" && request.method === "POST")
        return await uploadBackup(request, env);
      return fail(
        "تنزيل أو حذف النسخ عبر تيليجرام غير مدعوم. استخدم Dropbox.",
        410,
        env,
        "backup_disabled",
      );
    }
    if (url.pathname === "/api/devices" && request.method === "GET")
      return await listDevices(request, env);
    if (url.pathname === "/api/devices/revoke" && request.method === "POST")
      return await revokeDevice(request, env);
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
};

const DESKTOP_ORIGIN = "app://bundle";

const withDesktopCors = (response, request) => {
  const origin = String(request.headers.get("origin") || "").trim();
  if (origin !== DESKTOP_ORIGIN) return response;
  const headers = new Headers(response.headers);
  headers.set("access-control-allow-origin", origin);
  headers.set("vary", "origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

export default {
  async fetch(request, env) {
    const response = await handleRequest(request, env);
    return withDesktopCors(response, request);
  },
};
