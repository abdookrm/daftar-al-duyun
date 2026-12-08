import assert from "node:assert/strict";
import { parseBackupJson } from "../src/backup-import.js";

const store = {
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this, key) ? this[key] : null;
  },
  setItem(key, value) {
    this[key] = String(value);
  },
  removeItem(key) {
    delete this[key];
  },
};
globalThis.localStorage = store;

const { autoBackup, listAutoBackups, restoreAutoBackup } = await import(
  "../src/store.web.js"
);

const state = {
  schemaVersion: 1,
  settings: { currency: "SDG", lang: "ar" },
  contacts: [{ id: 1, n: "أحمد" }],
  debts: [{ id: 2, c: 1, debtor: 1, ao: 100, di: "2026-12-01" }],
  pays: [],
  nid: 3,
  ts: 1,
  dirty: false,
};

const key = await autoBackup(state);
assert.match(key, /^daftar-al-duyun:data:auto:\d{4}-\d{2}-\d{2}$/);
assert.ok(store.getItem(key));

const backups = await listAutoBackups();
assert.equal(backups.length, 1);
assert.equal(backups[0].id, key);

const restored = await restoreAutoBackup(key);
assert.equal(restored.contacts[0].n, "أحمد");
assert.equal(restored.debts[0].ao, 100);
assert.equal(restored.settings.currency, "SDG");

for (let day = 1; day <= 8; day += 1) {
  const date = `2026-11-${String(day).padStart(2, "0")}`;
  store.setItem(`daftar-al-duyun:data:auto:${date}`, "{}");
}
await autoBackup(state);
const trimmed = await listAutoBackups();
assert.equal(trimmed.length, 7);
assert.ok(trimmed.some((item) => item.id === key));

const imported = parseBackupJson(JSON.stringify(state));
assert.equal(imported.contacts[0].n, "أحمد");
assert.equal(imported.debts[0].ao, 100);
assert.equal(imported.adapter, null);

const legacyImported = parseBackupJson(
  JSON.stringify({
    customers: [{ id: 5, n: "سارة" }],
    tx: [{ c: 5, a: 900, d: "2026-12-01" }],
  }),
);
assert.equal(legacyImported.contacts[0].n, "سارة");
assert.equal(legacyImported.adapter, "legacy-json");
assert.throws(() => parseBackupJson("not json"), /نسخة احتياطية JSON/);
assert.throws(() => parseBackupJson("{}"), /لا يحتوي بيانات/);

await assert.rejects(() => restoreAutoBackup("../data.json"));
console.log("ok - daily backups are created, listed, restored, and pruned to seven");
console.log("7/7 passed");
