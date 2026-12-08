import { File } from "expo-file-system";
import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { backup } from "./store";
import {
  backupFileName,
  parseTelegramChat,
  parseTelegramMe,
  redactBackupState,
  telegramErrorText,
  telegramUrl,
} from "./cloud-core.js";

export async function shareBackupFile(
  state,
  { dialogTitle = "نسخة احتياطية", tag = "cloud" } = {},
) {
  const uri = await backup(redactBackupState(state), tag);
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("مشاركة الملفات غير متاحة على هذا الجهاز");
  await Sharing.shareAsync(uri, {
    mimeType: "application/json",
    UTI: "public.json",
    dialogTitle,
  });
  return { uri, name: backupFileName("daftar-al-duyun") };
}

export async function validateTelegramToken(token) {
  if (!String(token || "").trim()) throw new Error("أدخل توكن البوت أولًا");
  const response = await fetch(telegramUrl(token, "getMe"));
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return parseTelegramMe(payload);
}

export async function discoverTelegramChat(token, username) {
  const response = await fetch(
    `${telegramUrl(token, "getUpdates")}?limit=100&allowed_updates=${encodeURIComponent(
      JSON.stringify(["message", "channel_post"]),
    )}`,
  );
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return parseTelegramChat(payload, username);
}

export async function uploadTelegramBackup(
  state,
  { token, chatId, dialogTitle = "نسخة احتياطية دفتر الديون" } = {},
) {
  if (!token || !chatId) throw new Error("أدخل توكن البوت ومعرف المحادثة");
  const uri = await backup(redactBackupState(state), "cloud-telegram");
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", dialogTitle);
  form.append("document", new File(uri), backupFileName("daftar-al-duyun"));
  const response = await fetch(telegramUrl(token, "sendDocument"), {
    method: "POST",
    body: form,
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return payload.result;
}

export { downloadTelegramBackup } from "./cloud-core.js";
