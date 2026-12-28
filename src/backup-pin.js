import { readSecret, writeSecret, deleteSecret } from "./secret-store.js";
import {
  isValidBackupPin,
  normalizeBackupPinSettings,
} from "./backup-pin-core.js";

export const BACKUP_PIN_SECRET = "daftar-al-duyun.backup-pin";
export const BACKUP_PIN_SETTINGS_SECRET = "daftar-al-duyun.backup-pin-settings";

export async function readBackupPinSettings() {
  try {
    const raw = await readSecret(BACKUP_PIN_SETTINGS_SECRET);
    return normalizeBackupPinSettings(raw ? JSON.parse(raw) : null);
  } catch (error) {
    return normalizeBackupPinSettings(null);
  }
}

export async function saveBackupPinSettings(settings) {
  const next = normalizeBackupPinSettings(settings);
  await writeSecret(BACKUP_PIN_SETTINGS_SECRET, JSON.stringify(next));
  return next;
}

export async function readSavedBackupPin() {
  try {
    const pin = await readSecret(BACKUP_PIN_SECRET);
    return isValidBackupPin(pin) ? String(pin) : "";
  } catch (error) {
    return "";
  }
}

export async function saveBackupPin(pin) {
  if (!isValidBackupPin(pin))
    throw new Error("رمز النسخ غير صالح. استخدم 4 إلى 8 أرقام.");
  await writeSecret(BACKUP_PIN_SECRET, String(pin));
}

export async function clearSavedBackupPin() {
  try {
    await deleteSecret(BACKUP_PIN_SECRET);
  } catch (error) {}
}
