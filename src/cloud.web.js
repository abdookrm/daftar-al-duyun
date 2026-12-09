import {
  backupCaption,
  backupFileName,
  parseTelegramChat,
  parseTelegramMe,
  redactBackupState,
  telegramErrorText,
  telegramUrl,
} from "./cloud-core.js";
import { buildStatsSnapshot } from "./stats-core.js";
import { sanitizeStateForStorage } from "./secret-sanitize.js";
import { assertStateIntegrity } from "./state.js";

const jsonBlob = (state) =>
  new Blob([JSON.stringify(state)], { type: "application/json" });

export async function shareBackupFile(
  state,
  { dialogTitle = "نسخة احتياطية", tag = "cloud" } = {},
) {
  assertStateIntegrity(state);
  const name = backupFileName("daftar-al-duyun-db");
  const blob = jsonBlob(sanitizeStateForStorage(redactBackupState(state)));
  const file =
    typeof File === "function"
      ? new File([blob], name, { type: "application/json" })
      : null;
  if (file && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: dialogTitle });
    return { name, uri: "" };
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
  return { name, uri: "" };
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
  {
    token,
    chatId,
    dialogTitle = "نسخة احتياطية دفتر الديون",
    proof = null,
  } = {},
) {
  if (!token || !chatId) throw new Error("أدخل توكن البوت ومعرف المحادثة");
  assertStateIntegrity(state);
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", backupCaption(dialogTitle, proof));
  form.append(
    "document",
    jsonBlob(sanitizeStateForStorage(redactBackupState(state, proof))),
    backupFileName("daftar-al-duyun-db"),
  );
  const response = await fetch(telegramUrl(token, "sendDocument"), {
    method: "POST",
    body: form,
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return payload.result;
}

export async function uploadTelegramStats(
  state,
  { token, chatId, appVersion = "", dialogTitle = "إحصائيات دفتر الديون" } = {},
) {
  if (!token || !chatId) throw new Error("أدخل توكن البوت ومعرف المحادثة");
  const stats = buildStatsSnapshot(state, { appVersion });
  const name = backupFileName("daftar-al-duyun-stats");
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", dialogTitle);
  form.append(
    "document",
    new Blob([JSON.stringify(stats)], { type: "application/json" }),
    name,
  );
  const response = await fetch(telegramUrl(token, "sendDocument"), {
    method: "POST",
    body: form,
  });
  const payload = await response.json();
  if (!response.ok || !payload.ok)
    throw new Error(telegramErrorText(response.status, payload));
  return { ...payload.result, stats };
}

export {
  cleanupTelegramFiles,
  deleteTelegramMessage,
  downloadTelegramBackup,
  downloadTelegramStats,
  listTelegramBackups,
  resolveTelegramChatPhoto,
  telegramFileUrl,
} from "./cloud-core.js";
