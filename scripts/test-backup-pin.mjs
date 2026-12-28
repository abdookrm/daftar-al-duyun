import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  backupPinModeLabel,
  isValidBackupPin,
  normalizeBackupPinSettings,
  resolveBackupPin,
} from "../src/backup-pin-core.js";

assert.deepEqual(normalizeBackupPinSettings(null), {
  mode: "lock",
  remember: false,
});
assert.deepEqual(normalizeBackupPinSettings({}), {
  mode: "lock",
  remember: false,
});
assert.deepEqual(normalizeBackupPinSettings({ mode: "custom" }), {
  mode: "custom",
  remember: false,
});
assert.deepEqual(normalizeBackupPinSettings({ mode: "weird", remember: 1 }), {
  mode: "lock",
  remember: true,
});

assert.equal(isValidBackupPin("1234"), true);
assert.equal(isValidBackupPin(1234), true);
assert.equal(isValidBackupPin("12345678"), true);
assert.equal(isValidBackupPin("123"), false);
assert.equal(isValidBackupPin("123456789"), false);
assert.equal(isValidBackupPin("12a4"), false);
assert.equal(isValidBackupPin(""), false);

const lockSettings = { mode: "lock", remember: true };
const customSettings = { mode: "custom", remember: true };

// Lock mode: the unlock PIN held in memory is the backup PIN.
assert.equal(
  resolveBackupPin({
    settings: lockSettings,
    lockPin: "4321",
    savedPin: "4321",
    hasLock: true,
  }),
  "4321",
);
// No app lock: nothing to reuse, so the card asks every time.
assert.equal(
  resolveBackupPin({
    settings: lockSettings,
    lockPin: "",
    savedPin: "4321",
    hasLock: false,
  }),
  "",
);
// Lock enabled but the session has no PIN yet.
assert.equal(
  resolveBackupPin({ settings: lockSettings, hasLock: true }),
  "",
);

// Custom mode only trusts the PIN saved on this device.
assert.equal(
  resolveBackupPin({
    settings: customSettings,
    lockPin: "4321",
    savedPin: "9876",
    hasLock: true,
  }),
  "9876",
);
assert.equal(
  resolveBackupPin({
    settings: customSettings,
    lockPin: "4321",
    hasLock: true,
  }),
  "",
);

assert.equal(backupPinModeLabel(lockSettings, true), "lock");
assert.equal(backupPinModeLabel(lockSettings, false), "no-lock");
assert.equal(backupPinModeLabel(customSettings, true), "custom");

const desktop = readFileSync("desktop/electron/main.js", "utf8");
assert.match(desktop, /"daftar-al-duyun\.backup-pin"/);
assert.match(desktop, /"daftar-al-duyun\.backup-pin-settings"/);
assert.match(desktop, /\[BACKUP_PIN_KEY\]: "backup-pin\.bin"/);

const engine = readFileSync("src/sync/full-sync.js", "utf8");
assert.match(engine, /rotatePin:/);

const card = readFileSync("src/ui/DropboxCard.js", "utf8");
assert.match(card, /حفظ الرمز على هذا الجهاز/);
assert.match(card, /تغيير رمز النسخ/);
assert.match(card, /استخدام رمز القفل/);

console.log("ok - backup PIN defaults to the lock PIN and can be saved");
