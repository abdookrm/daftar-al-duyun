import { hashJson } from "./record-utils.js";
import { sanitizeStateForStorage } from "../secret-sanitize.js";

export const FULL_SYNC_FORMAT = "daftar-al-duyun-full-sync";
export const FULL_SYNC_VERSION = 1;
export const FULL_SYNC_STATE_NAME = "state.enc";
export const FULL_SYNC_BACKUPS_DIR = "backups";
export const FULL_SYNC_MAX_BACKUPS_WARNING = 3;
export const FULL_SYNC_MAX_BYTES = 8 * 1024 * 1024;

const clone = (value) =>
  value && typeof value === "object"
    ? JSON.parse(JSON.stringify(value))
    : value;

const cleanSyncSettings = (state) => {
  const sync = state?.settings?.sync;
  if (!sync || typeof sync !== "object") return state;
  const next = { ...sync };
  delete next.pending;
  delete next.conflictDetails;
  delete next.conflicts;
  delete next.cursor;
  delete next.baseRevision;
  delete next.lastRevision;
  delete next.overflow;
  delete next.lastSyncAt;
  delete next.lastBackupAt;
  delete next.lastRemoteRevision;
  delete next.lastRemoteUpdatedAt;
  delete next.lastStateHash;
  delete next.lastRemoteRev;
  delete next.lastRemoteServerModified;
  delete next.lastModifiedAt;
  return {
    ...state,
    settings: { ...state.settings, sync: next },
  };
};

export const cleanStateForFullSync = (state) =>
  cleanSyncSettings(sanitizeStateForStorage(clone(state)));

export const stateHash = (state) => hashJson(cleanStateForFullSync(state));

export const stateTimestamp = (state) => {
  const direct = Number(state?.ts);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const fallback = Date.parse(
    String(state?.settings?.sync?.lastModifiedAt || ""),
  );
  return Number.isFinite(fallback) ? fallback : 0;
};

export const stateUpdatedAt = (state) =>
  new Date(stateTimestamp(state) || Date.now()).toISOString();

export const buildFullSyncPayload = ({
  state,
  ledgerId,
  deviceId,
  revision = 1,
  updatedAt = stateUpdatedAt(state),
} = {}) => {
  if (!ledgerId) throw new Error("ledgerId مطلوب لمزامنة Dropbox.");
  if (!deviceId) throw new Error("deviceId مطلوب لمزامنة Dropbox.");
  const clean = cleanStateForFullSync(state);
  const payload = {
    format: FULL_SYNC_FORMAT,
    version: FULL_SYNC_VERSION,
    ledgerId: String(ledgerId),
    deviceId: String(deviceId),
    revision: Math.max(1, Number(revision) || 1),
    updatedAt: String(updatedAt || stateUpdatedAt(clean)),
    state: clean,
  };
  return { ...payload, hash: hashJson(payload) };
};

export const validateFullSyncPayload = (
  payload,
  { ledgerId = "", allowOtherLedger = false } = {},
) => {
  if (
    !payload ||
    typeof payload !== "object" ||
    payload.format !== FULL_SYNC_FORMAT ||
    Number(payload.version) !== FULL_SYNC_VERSION ||
    !payload.state ||
    typeof payload.state !== "object" ||
    !Array.isArray(payload.state.contacts) ||
    !Array.isArray(payload.state.debts) ||
    !Array.isArray(payload.state.pays)
  )
    throw new Error("ملف مزامنة Dropbox غير صالح.");
  if (ledgerId && String(payload.ledgerId || "") !== String(ledgerId))
    throw new Error("ملف مزامنة Dropbox يخص دفترًا آخر.");
  if (!allowOtherLedger && !String(payload.ledgerId || "").trim())
    throw new Error("ملف مزامنة Dropbox لا يحتوي معرف الدفتر.");
  if (!String(payload.deviceId || "").trim())
    throw new Error("ملف مزامنة Dropbox لا يحتوي معرف الجهاز.");
  const { hash, ...unsigned } = payload;
  if (!hash || hash !== hashJson(unsigned))
    throw new Error("تحقق سلامة ملف مزامنة Dropbox فشل.");
  return payload;
};

export const fullSyncTimestamp = (payload) => {
  const value = Date.parse(String(payload?.updatedAt || ""));
  return Number.isFinite(value) ? value : 0;
};

/**
 * Full sync is deliberately last-writer-wins. When timestamps are equal the
 * remote copy wins so two devices converge on one state instead of diverging.
 */
export const newestFullSync = (local, remote) => {
  if (!remote) return { source: "local", payload: local || null };
  if (!local) return { source: "remote", payload: remote };
  const localAt = stateTimestamp(local?.state) || fullSyncTimestamp(local);
  const remoteAt = stateTimestamp(remote?.state) || fullSyncTimestamp(remote);
  if (remoteAt > localAt) return { source: "remote", payload: remote };
  if (localAt > remoteAt) return { source: "local", payload: local };
  return { source: "remote", payload: remote };
};

/**
 * The caller must pass the current local state: a download can take a long
 * time, and an edit made meanwhile makes the local copy newer than the
 * snapshot the sync started with.
 */
const recordKeys = (rows) =>
  new Set(
    (Array.isArray(rows) ? rows : [])
      .map((row) => String(row?.u || row?.id || "").trim())
      .filter(Boolean),
  );

const missingCount = (localRows, remoteRows) => {
  const remote = recordKeys(remoteRows);
  let count = 0;
  for (const key of recordKeys(localRows)) if (!remote.has(key)) count += 1;
  return count;
};

/**
 * Records that exist only on this device and would disappear when the remote
 * state is adopted. Adopting replaces the whole ledger, so this is what the
 * user must be told about before the data is gone.
 */
export const stateLossReport = (local, remote) => {
  const contacts = missingCount(local?.contacts, remote?.contacts);
  const debts = missingCount(local?.debts, remote?.debts);
  const pays = missingCount(local?.pays, remote?.pays);
  return { contacts, debts, pays, total: contacts + debts + pays };
};

export const decideSyncAction = ({ local, remote, hash = stateHash }) => {
  if (!remote?.state) return "push";
  const localAt = stateTimestamp(local);
  const remoteAt = stateTimestamp(remote.state) || fullSyncTimestamp(remote);
  if (remoteAt > localAt) return "adopt";
  if (localAt > remoteAt) return "push";
  const localHash = hash(local);
  const remoteHash = hash(mergeLocalSettings(local, remote.state));
  return localHash === remoteHash ? "synced" : "adopt";
};

const preserveSyncIdentity = (local, remote) => {
  const localSync = local?.settings?.sync || {};
  const remoteSync = remote?.settings?.sync || {};
  return {
    ...remoteSync,
    ...localSync,
    ledgerId: localSync.ledgerId || remoteSync.ledgerId,
    deviceId: localSync.deviceId || remoteSync.deviceId,
  };
};

/**
 * Device-scoped settings must not travel between devices. Only the main
 * currency is part of the existing cross-device contract.
 */
export const mergeLocalSettings = (local, remote) => {
  const localSettings = local?.settings || {};
  const remoteSettings = remote?.settings || {};
  return {
    ...clone(remote),
    settings: {
      ...localSettings,
      currency: remoteSettings.currency || localSettings.currency,
      sync: preserveSyncIdentity(local, remote),
    },
  };
};

export const backupFileName = ({
  deviceId = "",
  at = Date.now(),
  nonce = "",
} = {}) => {
  const stamp = new Date(Number(at) || Date.now())
    .toISOString()
    .replace(/[:.]/g, "-");
  const device = String(deviceId || "device")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .slice(0, 48);
  const suffix = String(nonce || "")
    .replace(/[^A-Za-z0-9_-]+/g, "")
    .slice(0, 12);
  return `daftar-backup-${stamp}-${device}${suffix ? `-${suffix}` : ""}.json.enc`;
};
