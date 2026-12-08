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
  if (!wanted) throw new Error("أدخل معرف تيليجرام أولًا");
  const updates = payload.result.slice().reverse();
  for (const update of updates) {
    const message = update?.message || update?.channel_post;
    const chat = message?.chat;
    if (!chat) continue;
    const from = message?.from || {};
    const candidates = [from.username, chat.username].map(
      normalizeTelegramUsername,
    );
    if (!candidates.includes(wanted)) continue;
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
    "لم يتم العثور على محادثة. أرسل رسالة إلى البوت أولًا ثم أعد المحاولة.",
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
