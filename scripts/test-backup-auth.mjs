import assert from "node:assert/strict";
import {
  backupProofFromLock,
  canCreateCloudBackup,
  canSyncCloudBackup,
  hasBackupProof,
  normalizeBackupProof,
  verifyBackupPassword,
} from "../src/backup-auth.js";
import { hashPin } from "../src/pin-crypto.js";
import {
  backupCaption,
  mergeTelegramFileHistory,
  parseBackupProofFromCaption,
  redactBackupState,
} from "../src/cloud-core.js";

const salt = "test-salt";
const hash = await hashPin("1234", salt, 10000);
const lock = { v: 2, salt, hash, iterations: 10000 };
const proof = backupProofFromLock(lock);

assert.ok(proof);
assert.equal(proof.hash, hash);
assert.equal(canCreateCloudBackup(lock), true);
assert.equal(canCreateCloudBackup(null), false);
assert.equal(backupProofFromLock({ v: 1, salt, hash }), null);
assert.equal(hasBackupProof(proof), true);
assert.equal(hasBackupProof({}), false);
assert.deepEqual(normalizeBackupProof(proof), proof);
assert.equal(normalizeBackupProof({ ...proof, iterations: 1e12 }), null);
assert.equal(await verifyBackupPassword("1234", proof), true);
assert.equal(await verifyBackupPassword("0000", proof), false);
assert.equal(await verifyBackupPassword("12", proof), false);
assert.equal(
  await verifyBackupPassword("1234", { ...proof, iterations: 1e12 }),
  false,
);
assert.equal(canSyncCloudBackup(lock, proof), true);
assert.equal(canSyncCloudBackup(null, proof), false);

const caption = backupCaption("daftar-al-duyun-db", proof);
assert.match(caption, /^daftar-al-duyun-db\nDAD-BACKUP:/);
assert.deepEqual(parseBackupProofFromCaption(caption), proof);
assert.equal(parseBackupProofFromCaption("plain title"), null);
assert.equal(parseBackupProofFromCaption("DAD-BACKUP:{bad json}"), null);

const redacted = redactBackupState(
  {
    settings: {
      lang: "ar",
      cloud: {
        telegramToken: "secret",
        telegramDeviceToken: "device-secret",
        telegramAccountToken: "account-secret",
        telegramChatId: "42",
        telegramChatAvatar: "data:image/jpeg;base64,AA==",
      },
    },
    debts: [{ id: 1 }],
  },
  proof,
);
assert.equal(redacted.settings.cloud.telegramToken, "");
assert.equal(redacted.settings.cloud.telegramDeviceToken, "");
assert.equal(redacted.settings.cloud.telegramAccountToken, "");
assert.equal(redacted.settings.cloud.telegramChatAvatar, "");
assert.deepEqual(redacted.settings.cloud.telegramBackupProof, proof);

const localShare = redactBackupState({
  settings: {
    cloud: {
      telegramBackupProof: proof,
      telegramChatId: "42",
    },
  },
});
assert.equal(localShare.settings.cloud.telegramBackupProof, "");
assert.equal(localShare.settings.cloud.telegramChatId, "42");

const history = mergeTelegramFileHistory([], [
  {
    messageId: "99",
    kind: "database",
    chatId: "42",
    fileId: "file-99",
    fileName: "db.json",
    date: "2026-01-01T00:00:00.000Z",
    proof,
  },
]);
assert.deepEqual(history[0].proof, proof);

const historyRedacted = redactBackupState(
  { settings: { cloud: { telegramFileHistory: history } } },
  proof,
);
assert.equal(historyRedacted.settings.cloud.telegramFileHistory[0].proof, undefined);
assert.equal(historyRedacted.settings.cloud.telegramFileHistory[0].messageId, "99");

console.log("ok - app-lock backup proofs, password verification, captions, and redaction");
console.log("21/21 passed");
