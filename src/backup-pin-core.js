export const BACKUP_PIN_MODES = ["lock", "custom"];

export const isValidBackupPin = (pin) => /^\d{4,8}$/.test(String(pin || ""));

export const normalizeBackupPinSettings = (value) => ({
  mode: value?.mode === "custom" ? "custom" : "lock",
  remember: Boolean(value?.remember),
});

/**
 * The PIN available for a sync or backup without asking. In lock mode it comes
 * from the unlock PIN held in memory, so the app-lock and backup keys stay the
 * same until the user picks a separate one.
 */
export const resolveBackupPin = ({
  settings,
  lockPin = "",
  savedPin = "",
  hasLock = false,
}) => {
  const { mode } = normalizeBackupPinSettings(settings);
  if (mode === "lock") {
    if (!hasLock) return "";
    return isValidBackupPin(lockPin) ? String(lockPin) : "";
  }
  return isValidBackupPin(savedPin) ? String(savedPin) : "";
};

export const backupPinModeLabel = (settings, hasLock) => {
  const { mode } = normalizeBackupPinSettings(settings);
  if (mode === "custom") return "custom";
  return hasLock ? "lock" : "no-lock";
};
