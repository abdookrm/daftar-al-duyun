import { File, Paths } from "expo-file-system";
import * as Crypto from "expo-crypto";
import * as Sharing from "expo-sharing";
import { backup } from "./store";
import {
  backupCaption,
  backupFileName,
  redactBackupState,
} from "./cloud-core.js";
import { encryptBackupState } from "./backup-crypto.js";
import { buildStatsSnapshot } from "./stats-core.js";
import { buildMiniAppDataset } from "../cloudflare/telegram-worker/src/miniapp-data.js";
import { assertStateIntegrity } from "./state.js";
import { uploadWorkerFile, uploadWorkerSnapshot } from "./telegram-worker.js";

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
    appVersion = "",
    dialogTitle = "نسخة احتياطية دفتر الديون",
    pin = "",
    deviceId = "",
    revision = 0,
    baseRevision = 0,
  } = {},
) {
  if (!deviceToken) throw new Error("اربط محادثة تيليجرام أولًا.");
  assertStateIntegrity(state);
  const redacted = redactBackupState(state);
  const encrypted = await encryptBackupState(redacted, pin, {
    salt: Crypto.getRandomBytes(16),
    nonce: Crypto.getRandomBytes(24),
  });
  const fileName = backupFileName("daftar-al-duyun-db");
  const miniApp = buildMiniAppDataset(redacted, {
    source: { fileName },
  });
  const uri = await backup(encrypted, "cloud-telegram");
  return uploadWorkerFile({
    workerUrl,
    deviceToken,
    file: new File(uri),
    fileName,
    kind: "database",
    caption: backupCaption(dialogTitle),
    stats: buildStatsSnapshot(redacted, { appVersion }),
    deviceId,
    revision,
    baseRevision,
    miniApp,
  });
}

export async function uploadTelegramSnapshot(
  state,
  {
    workerUrl,
    deviceToken,
    appVersion = "",
    deviceId = "",
    dialogTitle = "لقطة كاملة — دفتر الديون",
    redact = false,
    pin = "",
    revision = 0,
    baseRevision = 0,
  } = {},
) {
  if (!deviceToken) throw new Error("اربط محادثة تيليجرام أولًا.");
  assertStateIntegrity(state);
  const payload = redact ? redactBackupState(state) : state;
  const encrypted = await encryptBackupState(payload, pin, {
    salt: Crypto.getRandomBytes(16),
    nonce: Crypto.getRandomBytes(24),
  });
  const fileName = backupFileName("daftar-al-duyun-full");
  const miniApp = buildMiniAppDataset(payload, {
    source: { fileName },
  });
  const uri = await backup(encrypted, "cloud-v2");
  return uploadWorkerSnapshot({
    workerUrl,
    deviceToken,
    file: new File(uri),
    fileName,
    schemaVersion: Number(state?.schemaVersion) || 1,
    appVersion,
    deviceId,
    revision,
    baseRevision,
    miniApp,
    caption: dialogTitle,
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
  listTelegramSnapshots,
  latestTelegramSnapshot,
  startTelegramLink,
  pollTelegramLink,
  cancelTelegramLink,
} from "./telegram-worker.js";
