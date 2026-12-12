export const PAIRING_FORMAT = "daftar-al-duyun-pairing";
export const PAIRING_VERSION = 1;

const TELEGRAM_KEYS = [
  "whatsapp",
  "telegram",
  "telegramWorkerUrl",
  "telegramChatId",
  "telegramChatTitle",
  "telegramLastFileId",
  "telegramLastFileName",
  "telegramLastUploadedAt",
  "telegramLastDbFileId",
  "telegramLastDbFileName",
  "telegramLastDbUploadedAt",
  "telegramLastStatsFileId",
  "telegramLastStatsFileName",
  "telegramLastStatsUploadedAt",
  "telegramStats",
];

const clone = (value) => {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch (error) {
    return value;
  }
};

export function buildPairingSettingsPackage(
  settings,
  { generatedAt = new Date().toISOString(), deviceName = "" } = {},
) {
  const cloud = settings?.cloud || {};
  const telegram = {};
  for (const key of TELEGRAM_KEYS) {
    if (cloud[key] === undefined || cloud[key] === null) continue;
    telegram[key] = clone(cloud[key]);
  }
  return {
    format: PAIRING_FORMAT,
    version: PAIRING_VERSION,
    generatedAt,
    deviceName: String(deviceName || ""),
    telegram,
  };
}

export function applyPairingSettingsPackage(settings, payload) {
  if (
    !payload ||
    typeof payload !== "object" ||
    payload.format !== PAIRING_FORMAT ||
    payload.version !== PAIRING_VERSION ||
    !payload.telegram ||
    typeof payload.telegram !== "object"
  )
    throw new Error("حزمة اقتران الأجهزة غير صالحة.");
  const current = settings?.cloud || {};
  const nextCloud = { ...current };
  const hasDeviceToken = Boolean(current.telegramDeviceToken);
  for (const key of TELEGRAM_KEYS) {
    const value = payload.telegram[key];
    if (value === undefined || value === null || value === "") continue;
    // A pairing package is controlled by the host. A guest that already has
    // its own Telegram session must keep that identity and Worker target;
    // otherwise the host could point the guest's token at its own chat or a
    // different Worker.
    if (hasDeviceToken && key !== "whatsapp") continue;
    nextCloud[key] = clone(value);
  }
  return {
    ...(settings || {}),
    cloud: nextCloud,
  };
}
