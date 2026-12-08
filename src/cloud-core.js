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
