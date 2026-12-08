import assert from "node:assert/strict";
import {
  buildPairingString,
  buildSyncSnapshot,
  openSyncSnapshot,
  parsePairingString,
  sealSyncSnapshot,
  validateSyncSnapshot,
} from "../src/sync-core.js";
import { buildPairingSettingsPackage } from "../src/pairing-core.js";

const key = new Uint8Array(32).fill(7);
const nonce = new Uint8Array(24).fill(9);
const state = {
  schemaVersion: 1,
  settings: {
    currency: "SDG",
    lang: "ar",
    cloud: { telegramToken: "secret", telegramChatId: "77" },
    lock: { pin: "1234" },
  },
  contacts: [{ id: 1, n: "أحمد", ph: "0912" }],
  debts: [{ id: 10, c: 1, ao: 100, debtor: true }],
  pays: [{ id: 20, d: 10, a: -40 }],
  nid: 30,
  ts: 123,
  dirty: true,
};

const snapshot = buildSyncSnapshot(state, {
  createdAt: "2026-12-07T00:00:00.000Z",
});
assert.equal(snapshot.format, "daftar-al-duyun-sync");
assert.equal(snapshot.version, 1);
assert.equal(snapshot.state.contacts[0].n, "أحمد");
assert.equal(snapshot.state.settings.currency, "SDG");
assert.equal(snapshot.state.settings.cloud, undefined);
assert.equal(snapshot.state.settings.lock, undefined);
assert.equal(snapshot.state.settings.lang, undefined);
assert.equal(snapshot.state.dirty, undefined);
assert.equal(snapshot.snapshotId, snapshot.hash.slice(0, 16));

const validated = validateSyncSnapshot(snapshot);
assert.deepEqual(validated.state, snapshot.state);

const envelope = sealSyncSnapshot(snapshot, key, nonce);
assert.equal(envelope.format, "daftar-al-duyun-sync-envelope");
assert.equal(envelope.snapshotId, snapshot.snapshotId);
assert.ok(envelope.data.length > 20);
assert.equal(JSON.stringify(envelope).includes("أحمد"), false);

const opened = openSyncSnapshot(envelope, key);
assert.deepEqual(opened.state, snapshot.state);
assert.equal(opened.hash, snapshot.hash);

assert.throws(
  () => openSyncSnapshot(envelope, new Uint8Array(32).fill(8)),
  /فك تشفير/,
);
assert.throws(
  () => validateSyncSnapshot({ ...snapshot, hash: "bad" }),
  /سلامة/,
);
assert.throws(
  () => sealSyncSnapshot(snapshot, new Uint8Array(16), nonce),
  /مفتاح/,
);

const telegram = buildPairingSettingsPackage(state.settings, {
  includeToken: false,
  generatedAt: "2026-12-07T00:00:00.000Z",
});
const withTelegram = buildSyncSnapshot(state, {
  createdAt: "2026-12-07T00:00:00.000Z",
  telegram,
});
assert.equal(withTelegram.telegram.telegram.telegramChatId, "77");
assert.equal(withTelegram.telegram.telegram.telegramToken, undefined);
assert.notEqual(withTelegram.snapshotId, snapshot.snapshotId);
const telegramEnvelope = sealSyncSnapshot(withTelegram, key, nonce);
const openedTelegram = openSyncSnapshot(telegramEnvelope, key);
assert.deepEqual(openedTelegram.telegram, telegram);
assert.throws(
  () =>
    validateSyncSnapshot({
      ...withTelegram,
      telegram: { ...telegram, telegram: { telegramChatId: "88" } },
    }),
  /سلامة/,
);
assert.throws(
  () => validateSyncSnapshot({ ...withTelegram, telegram: { format: "bad" } }),
  /اقتران/,
);

const pairing = buildPairingString({
  host: "192.168.1.20",
  port: 8787,
  code: "123456",
  key,
});
const parsed = parsePairingString(pairing);
assert.equal(parsed.host, "192.168.1.20");
assert.equal(parsed.port, 8787);
assert.equal(parsed.code, "123456");
assert.deepEqual(parsed.key, key);
assert.throws(() => parsePairingString("not-a-code"), /رمز الاقتران/);

console.log("ok - encrypted sync snapshot and pairing string");
