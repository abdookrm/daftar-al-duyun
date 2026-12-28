import assert from "node:assert/strict";
import fs from "node:fs";
import {
  FULL_SYNC_FORMAT,
  backupFileName,
  buildFullSyncPayload,
  cleanStateForFullSync,
  decideSyncAction,
  mergeLocalSettings,
  newestFullSync,
  stateHash,
  stateLossReport,
  stateTimestamp,
  validateFullSyncPayload,
} from "../src/sync/full-sync-core.js";

const local = {
  contacts: [{ id: 1, n: "A", u: "c_1" }],
  debts: [],
  pays: [],
  nid: 2,
  ts: 1000,
  settings: {
    currency: "USD",
    lang: "ar",
    cloud: {
      telegramToken: "bot-token",
      telegramDeviceToken: "device-token",
      telegramAccountToken: "account-token",
      telegramChatId: "123",
    },
    sync: {
      ledgerId: "l_test",
      deviceId: "d_test",
      lastBackupAt: "2026-12-07T10:00:00.000Z",
      lastRemoteRev: "rev-1",
      lastRemoteServerModified: "2026-12-07T10:00:00.000Z",
      pending: { ops: [1] },
      conflictDetails: [{ id: 1 }],
    },
  },
};

assert.equal(stateTimestamp({ ts: 1000 }), 1000);
assert.equal(
  stateTimestamp({
    settings: { sync: { lastModifiedAt: "2026-12-07T09:00:00.000Z" } },
  }),
  Date.parse("2026-12-07T09:00:00.000Z"),
);
assert.equal(stateTimestamp({}), 0);

const payload = buildFullSyncPayload({
  state: local,
  ledgerId: "l_test",
  deviceId: "d_test",
  revision: 2,
  updatedAt: "2026-12-07T10:00:00.000Z",
});

assert.equal(payload.format, FULL_SYNC_FORMAT);
assert.equal(payload.revision, 2);
assert.ok(payload.hash);
assert.equal(payload.state.settings.cloud.telegramToken, undefined);
assert.equal(payload.state.settings.cloud.telegramDeviceToken, undefined);
assert.equal(payload.state.settings.cloud.telegramAccountToken, undefined);
assert.equal(payload.state.settings.sync.pending, undefined);
assert.equal(payload.state.settings.sync.conflictDetails, undefined);
assert.equal(validateFullSyncPayload(payload, { ledgerId: "l_test" }), payload);

assert.throws(
  () =>
    validateFullSyncPayload(
      { ...payload, revision: 3 },
      { ledgerId: "l_test" },
    ),
  /تحقق سلامة/,
);
assert.throws(
  () =>
    validateFullSyncPayload(
      {
        ...payload,
        state: {},
        hash: "invalid",
      },
      { ledgerId: "l_test" },
    ),
  /غير صالح/,
);
assert.throws(
  () => validateFullSyncPayload(payload, { ledgerId: "l_other" }),
  /دفترًا آخر/,
);

const newer = buildFullSyncPayload({
  state: { ...local, ts: 2000 },
  ledgerId: "l_test",
  deviceId: "d_other",
  revision: 3,
  updatedAt: "2026-12-07T11:00:00.000Z",
});
assert.equal(newestFullSync(payload, newer).source, "remote");
assert.equal(newestFullSync(newer, payload).source, "local");

const tie = { ...payload, deviceId: "d_other", hash: "other" };
assert.equal(newestFullSync(payload, tie).source, "remote");

const newerStateOlderUpload = buildFullSyncPayload({
  state: { ...local, ts: 3000 },
  ledgerId: "l_test",
  deviceId: "d_test",
  revision: 4,
  updatedAt: "2026-12-07T11:00:00.000Z",
});
const olderStateNewerUpload = buildFullSyncPayload({
  state: { ...local, ts: 2000 },
  ledgerId: "l_test",
  deviceId: "d_other",
  revision: 5,
  updatedAt: "2026-12-07T23:00:00.000Z",
});
assert.equal(
  newestFullSync(newerStateOlderUpload, olderStateNewerUpload).source,
  "local",
);

const merged = mergeLocalSettings(local, {
  ...local,
  settings: {
    ...local.settings,
    currency: "EUR",
    theme: "remote-theme",
    cloud: { telegramToken: "remote-token" },
    sync: {
      ledgerId: "l_remote",
      deviceId: "d_remote",
      lastBackupAt: "2026-12-07T12:00:00.000Z",
    },
  },
});
assert.equal(merged.settings.currency, "EUR");
assert.equal(merged.settings.theme, undefined);
assert.equal(merged.settings.sync.ledgerId, "l_test");
assert.equal(merged.settings.sync.deviceId, "d_test");
assert.equal(merged.settings.sync.lastBackupAt, "2026-12-07T10:00:00.000Z");
assert.equal(
  stateHash(local),
  stateHash(
    mergeLocalSettings(local, {
      ...local,
      settings: {
        ...local.settings,
        theme: "remote-theme",
        sync: {
          ...local.settings.sync,
          ledgerId: "l_remote",
          deviceId: "d_remote",
        },
      },
    }),
  ),
);

const clean = cleanStateForFullSync(local);
assert.equal(clean.settings.cloud.telegramToken, undefined);
assert.equal(clean.settings.sync.pending, undefined);
assert.equal(clean.settings.sync.lastBackupAt, undefined);
assert.equal(clean.settings.sync.lastRemoteRev, undefined);
assert.equal(clean.settings.sync.lastRemoteServerModified, undefined);

const syncedLocal = {
  ...local,
  settings: {
    ...local.settings,
    sync: {
      ...local.settings.sync,
      lastSyncAt: "2026-12-07T12:00:00.000Z",
      lastRemoteRevision: 9,
      lastRemoteUpdatedAt: "2026-12-07T12:00:00.000Z",
      lastStateHash: "abc",
    },
  },
};
assert.equal(stateHash(local), stateHash(syncedLocal));

const name = backupFileName({
  deviceId: "d_test",
  at: Date.parse("2026-12-07T12:00:00.000Z"),
  nonce: "abc",
});
assert.match(
  name,
  /^daftar-backup-2026-12-07T12-00-00-000Z-d_test-abc\.json\.enc$/,
);

const remoteState = {
  ...local,
  contacts: [{ id: 1, n: "A-remote", u: "c_1" }],
  ts: 1000,
};
const remoteAt1000 = buildFullSyncPayload({
  state: remoteState,
  ledgerId: "l_test",
  deviceId: "d_remote",
  revision: 6,
  updatedAt: "2026-12-07T10:00:00.000Z",
});
// Edits made while a slow download was running must win over the snapshot the
// sync started with; comparing against that stale snapshot adopts and loses them.
assert.equal(
  decideSyncAction({ local: { ...local, ts: 5000 }, remote: remoteAt1000 }),
  "push",
);
assert.equal(decideSyncAction({ local, remote: remoteAt1000 }), "adopt");
assert.equal(
  decideSyncAction({ local: remoteState, remote: remoteAt1000 }),
  "synced",
);
assert.equal(decideSyncAction({ local, remote: null }), "push");
assert.equal(
  decideSyncAction({
    local: { ...local, ts: 3000 },
    remote: { ...remoteAt1000, state: { ...remoteState, ts: 4000 } },
  }),
  "adopt",
);

// Two devices edited offline; the newer state wins but the records that only
// exist on the losing side are reported so the app can keep and announce them.
const deviceA = {
  contacts: [{ u: "c_1" }, { u: "c_2" }],
  debts: [{ u: "d_1" }],
  pays: [{ u: "p_1" }, { u: "p_2" }],
};
const deviceB = {
  contacts: [{ u: "c_1" }],
  debts: [{ u: "d_1" }, { u: "d_2" }],
  pays: [{ u: "p_1" }],
};
assert.deepEqual(stateLossReport(deviceA, deviceB), {
  contacts: 1,
  debts: 0,
  pays: 1,
  total: 2,
});
assert.deepEqual(stateLossReport(deviceB, deviceA), {
  contacts: 0,
  debts: 1,
  pays: 0,
  total: 1,
});
assert.equal(stateLossReport(deviceA, deviceA).total, 0);

// The engine must keep the losing records and hand the report to the UI.
const engine = fs.readFileSync("src/sync/full-sync.js", "utf8");
assert.match(engine, /const preserveLocal = async/);
assert.match(engine, /stateLossReport\(/);
assert.match(engine, /conflict\.preserved/);
assert.match(engine, /return \{ state: next, conflict \}/);
for (const branch of ["revisedPayload", "conflict"]) void branch;

console.log("full sync checks passed");
