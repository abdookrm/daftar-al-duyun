import { File, Paths } from "expo-file-system";
import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { backup } from "./store";
import {
  backupCaption,
  backupFileName,
  redactBackupState,
} from "./cloud-core.js";
import { buildStatsSnapshot } from "./stats-core.js";
import { assertStateIntegrity } from "./state.js";
import { uploadWorkerFile } from "./telegram-worker.js";

export async function shareBackupFile(
  state,
  { dialogTitle = "نسخة احتياطية", tag = "cloud" } = {},
) {
  assertStateIntegrity(state);
  const uri = await backup(redactBackupState(state), tag);
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("مشاركة الملفات غير متاحة على هذا الجهاز");
  await Sharing.shareAsync(uri, {
    mimeType: "application/json",
    UTI: "public.json",
    dialogTitle,
  });
  return { uri, name: backupFileName("daftar-al-duyun-db") };
}

export async function uploadTelegramBackup(
  state,
  {
    workerUrl,
    deviceToken,
    dialogTitle = "نسخة احتياطية دفتر الديون",
    proof = null,
  } = {},
) {
  if (!deviceToken) throw new Error("اربط محادثة تيليجرام أولًا.");
  assertStateIntegrity(state);
  const uri = await backup(redactBackupState(state, proof), "cloud-telegram");
  return uploadWorkerFile({
    workerUrl,
    deviceToken,
    file: new File(uri),
    fileName: backupFileName("daftar-al-duyun-db"),
    kind: "database",
    caption: backupCaption(dialogTitle, proof),
  });
}

export async function uploadTelegramStats(
  state,
  {
    workerUrl,
    deviceToken,
    appVersion = "",
    dialogTitle = "إحصائيات دفتر الديون",
  } = {},
) {
  if (!deviceToken) throw new Error("اربط محادثة تيليجرام أولًا.");
  const stats = buildStatsSnapshot(state, { appVersion });
  const name = backupFileName("daftar-al-duyun-stats");
  const file = new File(Paths.cache, name);
  await file.write(JSON.stringify(stats));
  const result = await uploadWorkerFile({
    workerUrl,
    deviceToken,
    file,
    fileName: name,
    kind: "stats",
    caption: dialogTitle,
  });
  return { ...result, stats };
}

export {
  cleanupTelegramFiles,
  deleteTelegramMessage,
  downloadTelegramBackup,
  downloadTelegramStats,
  findTelegramBackup,
  listTelegramBackups,
  resolveTelegramChatPhoto,
  unlinkTelegramWorker,
  validateTelegramWorker,
  startTelegramLink,
  pollTelegramLink,
} from "./telegram-worker.js";
