import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  BACKUP_FORMAT,
  decryptBackupState,
  encryptBackupState,
  isEncryptedBackup,
} from "../src/backup-crypto.js";

const state = {
  schemaVersion: 1,
  contacts: [{ id: 1, n: "أحمد" }],
  debts: [{ id: 1, c: 1, a: 1000 }],
  pays: [],
};

const salt = randomBytes(16);
const nonce = randomBytes(24);
const envelope = await encryptBackupState(state, "1234", { salt, nonce });

assert.equal(envelope.format, BACKUP_FORMAT);
assert.equal(isEncryptedBackup(envelope), true);
assert.equal(isEncryptedBackup(JSON.stringify(envelope)), true);
assert.equal(isEncryptedBackup(JSON.stringify(state)), false);
assert.equal(JSON.stringify(envelope).includes("أحمد"), false);

const restored = await decryptBackupState(envelope, "1234");
assert.deepEqual(restored, state);

await assert.rejects(() => decryptBackupState(envelope, "9999"), /PIN/);
await assert.rejects(
  () =>
    decryptBackupState(
      { ...envelope, data: envelope.data.slice(0, -4) + "AAAA" },
      "1234",
    ),
  /تالفة|صالح/,
);
await assert.rejects(() => decryptBackupState(state, "1234"), /مشفرة/);

// Changing the app lock PIN must not re-key existing backups.
const newPinBackup = await encryptBackupState(state, "5678", {
  salt: randomBytes(16),
  nonce: randomBytes(24),
});
assert.deepEqual(await decryptBackupState(envelope, "1234"), state);
await assert.rejects(() => decryptBackupState(envelope, "5678"), /PIN/);
assert.deepEqual(await decryptBackupState(newPinBackup, "5678"), state);
await assert.rejects(() => decryptBackupState(newPinBackup, "1234"), /PIN/);

const compressed = await encryptBackupState(state, "1234", {
  salt: randomBytes(16),
  nonce: randomBytes(24),
  compress: true,
});
assert.equal(compressed.compression, "gzip");
assert.ok(compressed.data.length < envelope.data.length);
assert.deepEqual(await decryptBackupState(compressed, "1234"), state);
assert.equal(isEncryptedBackup(compressed), true);

console.log(
  "ok - encrypted backups hide state, round-trip, reject bad PINs, keep per-backup PINs, and support gzip",
);
