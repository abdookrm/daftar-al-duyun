import { parseStatsSnapshot } from "./stats-core.js";

export const normalizeTelegramUsername = (value) =>
  String(value || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();

export const telegramUrl = (token, method) =>
  `https://api.telegram.org/bot${String(token || "").trim()}/${method}`;

export const backupFileName = (prefix, date = new Date()) => {
  const pad = (value) => String(value).padStart(2, "0");
  return `${prefix}-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}.json`;
};

export function parseTelegramChat(payload, username) {
  if (!payload?.ok || !Array.isArray(payload.result))
    throw new Error("استجابة تيليجرام غير صالحة");
  const wanted = normalizeTelegramUsername(username);
  const updates = payload.result.slice().reverse();
  for (const update of updates) {
    const message = update?.message || update?.channel_post;
    const chat = message?.chat;
    if (!chat) continue;
    if (!wanted && chat.type && chat.type !== "private") continue;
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
    };
  }
  throw new Error(
    wanted
      ? "لم يتم العثور على محادثة بهذا المعرف. أرسل رسالة إلى البوت أولًا ثم أعد المحاولة."
      : "لم يتم العثور على محادثة. أرسل /start إلى البوت أولًا ثم أعد المحاولة.",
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


export const redactBackupState = (state) => ({
  ...state,
  settings: {
    ...(state?.settings || {}),
    cloud: {
      ...(state?.settings?.cloud || {}),
      telegramToken: "",
    },
  },
});

const isJsonDocument = (item) =>
  /\.json$/i.test(item.fileName) || item.mimeType === "application/json";

const isStatsDocument = (item) =>
  /(^|[-_])stats([-_.]|$)/i.test(item.fileName);

export function parseTelegramBackup(payload, chatId, { kind = "database" } = {}) {
  if (!payload?.ok || !Array.isArray(payload.result))
    throw new Error("استجابة تيليجرام غير صالحة");
  const wanted = String(chatId || "").trim();
  const documents = [];
  for (const update of payload.result) {
    const message = update?.message || update?.channel_post;
    const document = message?.document;
    if (!document?.file_id) continue;
    if (wanted && String(message.chat?.id) !== wanted) continue;
    documents.push({
      fileId: String(document.file_id),
      fileName: String(document.file_name || "backup.json"),
      mimeType: String(document.mime_type || ""),
      messageId: message.message_id,
      date: message.date,
    });
  }
  const jsonDocuments = documents.filter(isJsonDocument);
  const matching = jsonDocuments.filter((item) =>
    kind === "stats" ? isStatsDocument(item) : !isStatsDocument(item),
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
  const response = await fetch(
    `${telegramUrl(token, "getUpdates")}?limit=100&allowed_updates=${encodeURIComponent(
      JSON.stringify(["message", "channel_post"]),
    )}`,
  );
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return parseTelegramBackup(payload, chatId, { kind });
}

const readTelegramFile = async (token, target) => {
  const infoResponse = await fetch(
    `${telegramUrl(token, "getFile")}?file_id=${encodeURIComponent(target.fileId)}`,
  );
  const info = await infoResponse.json();
  if (!infoResponse.ok || !info.ok)
    throw new Error(telegramErrorText(infoResponse.status, info));
  const path = String(info.result?.file_path || "");
  if (!path) throw new Error("تعذّر تجهيز الملف من تيليجرام.");
  const url = `https://api.telegram.org/file/bot${String(token).trim()}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error("تعذّر تحميل الملف من تيليجرام.");
  return {
    text: await response.text(),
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
} = {}) => {
  if (!String(token || "").trim()) throw new Error("أدخل توكن البوت أولًا");
  if (fileId) {
    try {
      return await readTelegramFile(token, { fileId, fileName });
    } catch (error) {
      if (!chatId) throw error;
    }
  }
  const found = await findTelegramBackup({ token, chatId, kind });
  return readTelegramFile(token, found);
};

export async function downloadTelegramBackup({
  token,
  chatId,
  fileId,
  fileName,
} = {}) {
  const file = await downloadTelegramDocument({
    token,
    chatId,
    fileId,
    fileName,
    kind: "database",
  });
  let state;
  try {
    state = JSON.parse(file.text);
  } catch (error) {
    throw new Error("الملف المرفوع في تيليجرام ليس نسخة احتياطية JSON صالحة.");
  }
  if (
    !state ||
    typeof state !== "object" ||
    !["contacts", "debts", "pays", "customers", "tx"].some((key) =>
      Array.isArray(state[key]),
    )
  )
    throw new Error("الملف المرفوع في تيليجرام لا يحتوي بيانات دفتر الديون.");
  return { state, name: file.name, fileId: file.fileId };
}

export async function downloadTelegramStats({
  token,
  chatId,
  fileId,
  fileName,
} = {}) {
  const file = await downloadTelegramDocument({
    token,
    chatId,
    fileId,
    fileName,
    kind: "stats",
  });
  let stats;
  try {
    stats = parseStatsSnapshot(file.text);
  } catch (error) {
    throw new Error("الملف المرفوع في تيليجرام لا يحتوي إحصائيات صالحة.");
  }
  return { stats, name: file.name, fileId: file.fileId };
}
