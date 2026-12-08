export const PAIRING_FORMAT = "daftar-al-duyun-pairing";
export const PAIRING_VERSION = 1;

const TELEGRAM_KEYS = [
  "whatsapp",
  "telegram",
  "telegramToken",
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
  { includeToken = true, generatedAt = new Date().toISOString(), deviceName = "" } = {},
) {
  const cloud = settings?.cloud || {};
  const telegram = {};
  for (const key of TELEGRAM_KEYS) {
    if (cloud[key] === undefined || cloud[key] === null) continue;
    telegram[key] = clone(cloud[key]);
  }
  if (!includeToken) delete telegram.telegramToken;
  return {
    format: PAIRING_FORMAT,
    version: PAIRING_VERSION,
    generatedAt,
    deviceName: String(deviceName || ""),
    telegram,
  };
}

export function applyPairingSettingsPackage(
  settings,
  payload,
  { allowToken = true } = {},
) {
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
  for (const key of TELEGRAM_KEYS) {
    if (key === "telegramToken" && !allowToken) continue;
    const value = payload.telegram[key];
    if (value === undefined || value === null || value === "") continue;
    nextCloud[key] = clone(value);
  }
  return {
    ...(settings || {}),
    cloud: nextCloud,
  };
}
