import assert from "node:assert/strict";
import {
  applyOps,
  buildDelta,
  diffStates,
  ensureRecordUuids,
  verifyDelta,
} from "../src/sync/delta-core.js";
import {
  coalesceOps,
  createOutbox,
  outboxFromJSON,
} from "../src/sync/outbox.js";
import { detectConflicts, resolveConflict } from "../src/sync/conflicts.js";
import {
  createDropboxLog,
  discoverRemoteLedger,
  SyncConflictError,
} from "../src/sync/dropbox-log.js";
import { createSyncEngine } from "../src/sync/engine.js";

let seq = 0;
const createId = (prefix) => `${prefix}_${++seq}`;
const at = "2026-12-13T10:00:00.000Z";

const baseState = () => ({
  contacts: [
    { id: 1, n: "أحمد", ph: "091", archived: false },
    { id: 2, n: "سارة", ph: "092", archived: false },
  ],
  debts: [{ id: 3, c: 1, debtor: true, desc: "قرض", ao: 1000, settled: false }],
  pays: [],
  settings: { currency: "SDG" },
  nid: 4,
  ts: 0,
});

ensureRecordUuids(baseState(), { createId, now: at });
const initial = baseState();
ensureRecordUuids(initial, { createId, now: at });

const after = JSON.parse(JSON.stringify(initial));
after.contacts[0].n = "أحمد محمد";
after.contacts.push({ id: after.nid++, n: "خالد", ph: "093" });
after.debts[0].ao = 1500;
after.pays.push({
  id: after.nid++,
  d: after.debts[0].id,
  a: 500,
  dt: "2026-12-13",
  at,
  n: "دفعة",
});
after.contacts = after.contacts.filter((entry) => entry.id !== 2);

const ops = diffStates(initial, after, { createId, at, baseRevision: 3 });
assert.equal(ops.length, 5);
assert.ok(ops.some((entry) => entry.type === "contact.create"));
assert.ok(ops.some((entry) => entry.type === "contact.update"));
assert.ok(ops.some((entry) => entry.type === "contact.delete"));
assert.ok(ops.some((entry) => entry.type === "debt.update"));
assert.ok(ops.some((entry) => entry.type === "payment.create"));
const payment = ops.find((entry) => entry.type === "payment.create");
assert.ok(payment.payload.debtUuid);
assert.ok(payment.payload.debtUuid.startsWith("d_"));

const applied = JSON.parse(JSON.stringify(initial));
const result = applyOps(applied, ops, { deviceId: "d_A", now: at });
assert.equal(result.conflicts.length, 0);
assert.equal(applied.contacts.length, 2);
assert.equal(
  applied.contacts.find((entry) => entry.u === initial.contacts[0].u).n,
  "أحمد محمد",
);
assert.equal(applied.debts[0].ao, 1500);
assert.equal(applied.pays.length, 1);
assert.equal(applied.pays[0].d, applied.debts[0].id);
assert.ok(
  applied.syncTombstones.some((entry) => entry.uuid === initial.contacts[1].u),
);

const delta = buildDelta({
  ledgerId: "l_1",
  deviceId: "d_A",
  baseRevision: 3,
  revision: 4,
  ops,
  at,
});
assert.ok(verifyDelta(delta));
assert.equal(delta.hash.length, 64);

const coalesced = coalesceOps([
  {
    opId: "o1",
    type: "contact.update",
    entityUuid: "c_1",
    patch: { n: "أ" },
    at,
  },
  {
    opId: "o2",
    type: "contact.update",
    entityUuid: "c_1",
    patch: { ph: "09" },
    at,
  },
  {
    opId: "o3",
    type: "debt.update",
    entityUuid: "d_1",
    patch: { ao: 10 },
    at,
  },
  {
    opId: "o4",
    type: "debt.delete",
    entityUuid: "d_1",
    at,
  },
]);
assert.equal(coalesced.length, 2);
assert.deepEqual(coalesced[0].patch, { n: "أ", ph: "09" });
assert.equal(coalesced[1].type, "debt.delete");

const outbox = createOutbox({ ledgerId: "l_1", deviceId: "d_A", now: () => 1 });
outbox.add([
  {
    opId: "a",
    type: "contact.update",
    entityUuid: "c_1",
    patch: { n: "أ" },
    at,
  },
  {
    opId: "b",
    type: "contact.update",
    entityUuid: "c_1",
    patch: { n: "أحمد" },
    at,
  },
]);
assert.equal(outbox.count, 1);
assert.equal(outbox.pending({ at: 2 }).length, 1);
assert.equal(outbox.pending()[0].patch.n, "أحمد");
outbox.fail(["a"], { at: 1, baseDelay: 10 });
assert.equal(outbox.pending({ at: 2 }).length, 0);
assert.equal(outbox.pending({ at: 9999 }).length, 1);
outbox.ack(["a"]);
assert.equal(outbox.count, 0);

const boundedOutbox = createOutbox({ ledgerId: "l_1", maxOps: 1 });
boundedOutbox.add([
  {
    opId: "o1",
    type: "contact.create",
    entityUuid: "c_1",
    payload: { n: "أ" },
  },
  {
    opId: "o2",
    type: "contact.create",
    entityUuid: "c_2",
    payload: { n: "ب" },
  },
]);
assert.equal(boundedOutbox.count, 2);
assert.equal(boundedOutbox.overflow, true);
assert.equal(boundedOutbox.dropped, 0);
boundedOutbox.ack(["o1"]);
assert.equal(boundedOutbox.overflow, false);

const restoredOutbox = outboxFromJSON(
  JSON.stringify({
    ledgerId: "l_1",
    deviceId: "d_A",
    lastRevision: 4,
    ops: [
      {
        opId: "x",
        type: "contact.update",
        entityUuid: "c_1",
        patch: { n: "س" },
        at,
      },
    ],
  }),
);
assert.equal(restoredOutbox.lastRevision, 4);
assert.equal(restoredOutbox.count, 1);

const localMoney = {
  opId: "local",
  type: "debt.update",
  entityUuid: "d_1",
  patch: { ao: 2000 },
  at,
};
const remoteMoney = {
  opId: "remote",
  type: "debt.update",
  entityUuid: "d_1",
  patch: { ao: 1800 },
  at,
};
const moneyConflicts = detectConflicts([localMoney], [remoteMoney]);
assert.equal(moneyConflicts.length, 1);
assert.equal(moneyConflicts[0].severity, "money");
assert.equal(resolveConflict(moneyConflicts[0], "local").patch.ao, 2000);
assert.equal(resolveConflict(moneyConflicts[0], "remote").patch.ao, 1800);

const deleteConflict = detectConflicts(
  [
    {
      opId: "u",
      type: "contact.update",
      entityUuid: "c_1",
      patch: { n: "x" },
      at,
    },
  ],
  [{ opId: "d", type: "contact.delete", entityUuid: "c_1", at }],
);
assert.equal(deleteConflict[0].severity, "delete");

const classMemoryTransport = () => {
  const files = new Map();
  let rev = 0;
  const meta = (path, text) => ({
    ".tag": "file",
    path_lower: path.toLowerCase(),
    path_display: path,
    name: path.split("/").pop(),
    size: text.length,
    rev: `rev-${++rev}`,
    server_modified: at,
  });
  return {
    files,
    async createFolder() {},
    async upload(path, text, { mode = "add", rev: expected } = {}) {
      const key = path.toLowerCase();
      const current = files.get(key);
      if (mode === "add" && current) throw new Error("path/conflict");
      if (mode === "update" && current && expected && current.rev !== expected)
        throw new Error("path/conflict");
      const value = meta(path, text);
      files.set(key, { ...value, text });
      return value;
    },
    async download(path) {
      const value = files.get(path.toLowerCase());
      if (!value) throw new Error("path/not_found");
      return value.text;
    },
    async delete(path) {
      if (!files.delete(path.toLowerCase())) throw new Error("path/not_found");
    },
    async getMetadata(path) {
      const value = files.get(path.toLowerCase());
      return value ? { ...value } : null;
    },
    async list(path, { recursive = true } = {}) {
      const prefix = path.toLowerCase().replace(/\/$/, "");
      const entries = [...files.values()]
        .filter((entry) => {
          const value = entry.path_lower;
          return recursive
            ? value.startsWith(`${prefix}/`)
            : value.startsWith(`${prefix}/`) &&
                !value.slice(prefix.length + 1).includes("/");
        })
        .map((entry) => ({ ...entry }));
      return { entries, cursor: "c1", has_more: false };
    },
    async listContinue() {
      return { entries: [], cursor: "c1", has_more: false };
    },
  };
};

const discoveryTransport = {
  async list(path) {
    if (path === "/Apps/Daftar/ledgers")
      return {
        entries: [
          {
            ".tag": "folder",
            path_display: "/Apps/Daftar/ledgers/l_remote",
          },
        ],
      };
    if (path === "/Apps/Daftar/ledgers/l_remote/bases")
      return {
        entries: [
          {
            ".tag": "file",
            path_display:
              "/Apps/Daftar/ledgers/l_remote/bases/0000000000000001-a.json.enc",
            server_modified: at,
          },
        ],
      };
    return { entries: [] };
  },
  async listContinue() {
    return { entries: [], has_more: false };
  },
  async getMetadata(path) {
    return path === "/Apps/Daftar/ledgers/l_remote/manifest.json.enc"
      ? { ".tag": "file" }
      : null;
  },
};
assert.equal(
  await discoverRemoteLedger({
    transport: discoveryTransport,
    currentLedgerId: "l_empty",
  }),
  "l_remote",
);
assert.equal(
  await discoverRemoteLedger({
    transport: discoveryTransport,
    currentLedgerId: "l_remote",
  }),
  null,
);

const transport = classMemoryTransport();
const logA = createDropboxLog({
  ledgerId: "l_1",
  deviceId: "d_A",
  transport,
  now: () => Date.parse(at),
});
const logB = createDropboxLog({
  ledgerId: "l_1",
  deviceId: "d_B",
  transport,
  now: () => Date.parse(at),
});

const deltaA = buildDelta({
  ledgerId: "l_1",
  deviceId: "d_A",
  baseRevision: 0,
  revision: 1,
  ops: [localMoney],
  at,
});
await logA.pushDelta(deltaA);
const pulledByB = await logB.pull();
assert.equal(pulledByB.deltas.length, 1);
assert.equal(pulledByB.deltas[0].deviceId, "d_A");

await logA.upload("/bases/0000000000000001-legacy.json.enc", {
  format: "daftar-al-duyun-base",
  version: 1,
  ledgerId: "l_1",
  deviceId: "d_A",
  revision: 1,
  createdAt: at,
  state: initial,
});
const logLegacy = createDropboxLog({
  ledgerId: "l_legacy",
  deviceId: "d_C",
  transport,
  now: () => Date.parse(at),
});
const pulledLegacy = await logLegacy.pull();
assert.ok(
  pulledLegacy.bases.some(
    (entry) =>
      entry.path === "/bases/0000000000000001-legacy.json.enc" &&
      entry.revision === 1,
  ),
);
let legacyState = {
  contacts: [],
  debts: [],
  pays: [],
  nid: 1,
  ts: 0,
  settings: {},
};
logLegacy.cursor = "";
const legacyOutbox = createOutbox({ ledgerId: "l_legacy", deviceId: "d_C" });
const engineLegacy = createSyncEngine({
  ledgerId: "l_legacy",
  deviceId: "d_C",
  outbox: legacyOutbox,
  log: logLegacy,
  getState: () => legacyState,
  setState: (next) => {
    legacyState = next;
  },
  now: () => at,
});
await engineLegacy.pull();
assert.equal(legacyState.contacts.length, initial.contacts.length);
assert.equal(legacyState.debts[0].ao, 1000);
assert.equal(engineLegacy.baseRevision, 1);
engineLegacy.cursor = "c1";
await engineLegacy.restoreBase("/bases/0000000000000001-legacy.json.enc");
assert.equal(engineLegacy.cursor, "");
assert.equal(engineLegacy.baseRevision, 1);

const base = await logA.pushBase(initial, { revision: 1 });
assert.ok(base.path.includes("/bases/"));
const originalUpload = transport.upload;
transport.upload = async (path, text, options) => {
  if (path === base.path) throw new Error("Dropbox HTTP 400");
  return originalUpload(path, text, options);
};
const reusedBase = await logA.pushBase(initial, { revision: 1 });
transport.upload = originalUpload;
assert.equal(reusedBase.path, base.path);

const clockTransport = classMemoryTransport();
let clock = Date.parse(at);
const logClock = createDropboxLog({
  ledgerId: "l_clock",
  deviceId: "d_clock",
  transport: clockTransport,
  now: () => clock,
});
const clockBase1 = await logClock.pushBase(initial, { revision: 1 });
clock += 60_000;
const clockBase2 = await logClock.pushBase(initial, { revision: 1 });
assert.equal(clockBase2.path, clockBase1.path);
const manifest = await logA.writeManifest({
  basePath: base.path,
  revision: 1,
  latestRevision: 1,
});
assert.ok(manifest);

transport.files.set(logA.manifestPath.toLowerCase(), {
  ".tag": "file",
  path_lower: logA.manifestPath.toLowerCase(),
  path_display: logA.manifestPath,
  name: logA.manifestPath.split("/").pop(),
  size: 3,
  rev: "rev-broken",
  server_modified: at,
  text: "not-json",
});
const unreadable = await logA.readManifest();
assert.equal(unreadable.unreadable, true);
assert.equal(unreadable.rev, "rev-broken");
const repaired = await logA.writeManifest(
  { basePath: base.path, revision: 1, latestRevision: 1 },
  { expectedRev: unreadable.rev },
);
assert.ok(repaired);
assert.equal((await logA.readManifest()).basePath, base.path);
await logB.createLease(base.path, { ttlMs: 60000 });
await assert.rejects(
  () => logA.deleteBackupSafe(base.path, { force: false }),
  (error) => error instanceof SyncConflictError && error.code === "leased",
);
await logB.releaseLease(base.path);
await assert.rejects(
  () => logA.deleteBackupSafe(base.path, { force: false }),
  (error) => error.code === "active_base",
);
const second = await logA.pushBase(initial, { revision: 2 });
await logA.deleteBackupSafe(base.path, { replacementPath: second.path });
assert.equal(await transport.getMetadata(base.path), null);

const memoryStore = (() => {
  let state = JSON.parse(JSON.stringify(initial));
  return {
    get: () => state,
    set: (next) => {
      state = next;
    },
  };
})();
const store = memoryStore;
const outboxA = createOutbox({ ledgerId: "l_1", deviceId: "d_A" });
const engineA = createSyncEngine({
  ledgerId: "l_1",
  deviceId: "d_A",
  outbox: outboxA,
  log: logA,
  getState: store.get,
  setState: store.set,
  now: () => at,
});
const nextState = JSON.parse(JSON.stringify(store.get()));
nextState.contacts[0].n = "تغيير محلي";
store.set(nextState);
engineA.record(initial, nextState);
assert.equal(outboxA.count, 1);
const pushed = await engineA.sync();
assert.ok(pushed.pushed);
assert.equal(outboxA.count, 0);
assert.equal(engineA.status().lastSyncAt, at);
assert.equal(engineA.status().lastBackupAt, "");

console.log("sync delta checks passed");

const conflictTransport = classMemoryTransport();
const logC1 = createDropboxLog({
  ledgerId: "l_2",
  deviceId: "d_A",
  transport: conflictTransport,
  now: () => Date.parse(at),
});
const logC2 = createDropboxLog({
  ledgerId: "l_2",
  deviceId: "d_B",
  transport: conflictTransport,
  now: () => Date.parse(at),
});
const stateA = JSON.parse(JSON.stringify(initial));
const stateB = JSON.parse(JSON.stringify(initial));
const outboxC1 = createOutbox({ ledgerId: "l_2", deviceId: "d_A" });
const outboxC2 = createOutbox({ ledgerId: "l_2", deviceId: "d_B" });
const engineC1 = createSyncEngine({
  ledgerId: "l_2",
  deviceId: "d_A",
  outbox: outboxC1,
  log: logC1,
  getState: () => stateA,
  setState: (next) => Object.assign(stateA, next),
  now: () => at,
});
const engineC2 = createSyncEngine({
  ledgerId: "l_2",
  deviceId: "d_B",
  outbox: outboxC2,
  log: logC2,
  getState: () => stateB,
  setState: (next) => Object.assign(stateB, next),
  now: () => at,
});
stateA.debts[0].ao = 1500;
engineC1.record(initial, stateA);
await engineC1.sync();

stateB.debts[0].ao = 2000;
engineC2.record(initial, stateB);
const pulledConflict = await engineC2.pull();
assert.equal(stateB.debts[0].ao, 2000);
assert.equal(pulledConflict.conflicts.length, 1);
assert.equal(pulledConflict.conflicts[0].severity, "money");
assert.equal(pulledConflict.conflictDetails.length, 1);
await engineC2.resolveConflict(pulledConflict.conflictDetails[0], "remote");
assert.equal(stateB.debts[0].ao, 1500);
assert.equal(outboxC2.count, 0);

const stateC = JSON.parse(JSON.stringify(initial));
const outboxC3 = createOutbox({ ledgerId: "l_2", deviceId: "d_C" });
const engineC3 = createSyncEngine({
  ledgerId: "l_2",
  deviceId: "d_C",
  outbox: outboxC3,
  log: logC2,
  getState: () => stateC,
  setState: (next) => Object.assign(stateC, next),
  now: () => at,
});
await engineC3.pull();
const backupProgress = [];
const backupResult = await engineC1.backup({
  onProgress: (progress) => backupProgress.push(progress),
});
assert.equal(engineC1.status().lastBackupAt, at);
assert.ok(backupProgress.some((progress) => progress.phase === "base"));
assert.ok(backupProgress.some((progress) => progress.phase === "manifest"));
assert.equal(backupProgress.at(-1).phase, "done");

const originalHeartbeat = logC1.heartbeat;
logC1.heartbeat = async () => {
  throw new Error("Dropbox HTTP 400 (files/upload)");
};
try {
  await engineC1.sync();
  await engineC1.backup();
} finally {
  logC1.heartbeat = originalHeartbeat;
}
const restoreProgress = [];
await engineC1.restoreBase(backupResult.path, {
  onProgress: (progress) => restoreProgress.push(progress),
});
assert.ok(restoreProgress.some((progress) => progress.phase === "download"));
assert.ok(restoreProgress.some((progress) => progress.phase === "apply"));
assert.equal(restoreProgress.at(-1).phase, "done");
engineC1.reset();
assert.equal(engineC1.status().lastSyncAt, "");
assert.equal(engineC1.status().lastBackupAt, "");
await assert.rejects(
  () => engineC3.backup(),
  (error) => error.code === "backup_device_conflict",
);

console.log("sync conflict checks passed");
