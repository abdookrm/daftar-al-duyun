import {
  backupCaption,
  backupFileName,
  redactBackupState,
} from "./cloud-core.js";
import { encryptBackupState } from "./backup-crypto.js";
import { buildStatsSnapshot } from "./stats-core.js";
import { buildMiniAppDataset } from "../cloudflare/telegram-worker/src/miniapp-data.js";
import { sanitizeStateForStorage } from "./secret-sanitize.js";
import { assertStateIntegrity } from "./state.js";
import { uploadWorkerFile, uploadWorkerSnapshot } from "./telegram-worker.js";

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
  const redacted = sanitizeStateForStorage(redactBackupState(state));
  const encrypted = await encryptBackupState(redacted, pin, {
    salt: globalThis.crypto.getRandomValues(new Uint8Array(16)),
    nonce: globalThis.crypto.getRandomValues(new Uint8Array(24)),
  });
  const fileName = backupFileName("daftar-al-duyun-db");
  const miniApp = buildMiniAppDataset(redacted, { source: { fileName } });
  return uploadWorkerFile({
    workerUrl,
    deviceToken,
    file: jsonBlob(encrypted),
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
    salt: globalThis.crypto.getRandomValues(new Uint8Array(16)),
    nonce: globalThis.crypto.getRandomValues(new Uint8Array(24)),
  });
  const fileName = backupFileName("daftar-al-duyun-full");
  const miniApp = buildMiniAppDataset(payload, { source: { fileName } });
  return uploadWorkerSnapshot({
    workerUrl,
    deviceToken,
    file: jsonBlob(encrypted),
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
  const result = await uploadWorkerFile({
    workerUrl,
    deviceToken,
    file: new Blob([JSON.stringify(stats)], { type: "application/json" }),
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
  cancelTelegramLink,
  listTelegramSnapshots,
  latestTelegramSnapshot,
} from "./telegram-worker.js";
