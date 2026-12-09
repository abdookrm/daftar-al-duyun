const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

const randomUuid = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    const digit = char === "x" ? value : (value & 0x3) | 0x8;
    return digit.toString(16);
  });
};

export function newId(prefix = "l") {
  return `${prefix}_${randomUuid()}`;
}

export function isSafeId(value) {
  return typeof value === "string" && SAFE_ID.test(value);
}

export function assertSafeId(value, label = "id") {
  if (!isSafeId(value)) throw new Error(`Invalid ${label}`);
  return value;
}

export function ledgerPath(ledgerId) {
  return `/ledgers/${assertSafeId(ledgerId, "ledgerId")}`;
}

export function ledgerMetaPath(ledgerId) {
  return `${ledgerPath(ledgerId)}/meta.json`;
}

export function customerPath(ledgerId, customerId) {
  return `${ledgerPath(ledgerId)}/customers/${assertSafeId(customerId, "customerId")}.json`;
}

export function tombstonePath(ledgerId, customerId) {
  return `${ledgerPath(ledgerId)}/tombstones/${assertSafeId(customerId, "customerId")}.json`;
}

export function localLedgerDir(ledgerId) {
  return `ledgers/${assertSafeId(ledgerId, "ledgerId")}`;
}

export const ACTIVE_LEDGER_FILE = "active-ledger.json";

export function normalizeLedgerMeta(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!isSafeId(raw.ledgerId)) return null;
  return {
    schemaVersion: Math.max(1, Number(raw.schemaVersion) || 1),
    ledgerId: raw.ledgerId,
    name: String(raw.name || "").trim() || "دفتر",
    currency: String(raw.currency || "SDG").toUpperCase(),
    createdAt: String(raw.createdAt || ""),
    updatedAt: String(raw.updatedAt || raw.createdAt || ""),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : null,
    createdByDevice: String(raw.createdByDevice || ""),
  };
}

export function createLedgerMeta({
  ledgerId = newId("l"),
  name = "دفتر",
  currency = "SDG",
  now = new Date().toISOString(),
  deviceId = "",
} = {}) {
  return normalizeLedgerMeta({
    schemaVersion: 1,
    ledgerId,
    name,
    currency,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    createdByDevice: deviceId,
  });
}

export function normalizeActiveLedger(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!isSafeId(raw.activeLedgerId)) return null;
  return {
    dropboxAccountId: String(raw.dropboxAccountId || ""),
    activeLedgerId: raw.activeLedgerId,
    deviceId: String(raw.deviceId || ""),
    lastCursor: String(raw.lastCursor || ""),
  };
}

const stamp = (record) => String(record?.updatedAt || record?.createdAt || "");
const deletedStamp = (record) => String(record?.deletedAt || "");

const newer = (left, right) => {
  const l = stamp(left);
  const r = stamp(right);
  if (l === r) return 0;
  return l > r ? 1 : -1;
};

const mergeCollection = (local, remote, kind, conflicts) => {
  const map = new Map();
  for (const item of [...(local || []), ...(remote || [])]) {
    if (!item?.id) continue;
    const current = map.get(item.id);
    if (!current) {
      map.set(item.id, { ...item });
      continue;
    }
    const comparison = newer(item, current);
    const deletedComparison =
      deletedStamp(item) && deletedStamp(current)
        ? deletedStamp(item).localeCompare(deletedStamp(current))
        : 0;
    if (deletedComparison > 0) {
      map.set(item.id, { ...item });
      continue;
    }
    if (deletedComparison < 0) continue;
    if (comparison >= 0) {
      if (
        comparison === 0 &&
        JSON.stringify(item) !== JSON.stringify(current) &&
        Number(item.amount) !== Number(current.amount)
      ) {
        conflicts.push({ kind, id: item.id, local: current, remote: item });
      }
      map.set(item.id, { ...item });
    }
  }
  return Array.from(map.values());
};

export function mergeCustomerFiles(local, remote) {
  if (!local) return { merged: remote, conflicts: [] };
  if (!remote) return { merged: local, conflicts: [] };
  const conflicts = [];
  const localNewer = newer(local, remote) >= 0;
  const base = localNewer ? local : remote;
  const other = localNewer ? remote : local;
  const merged = {
    ...other,
    ...base,
    debts: mergeCollection(local.debts, remote.debts, "debt", conflicts),
    payments: mergeCollection(
      local.payments,
      remote.payments,
      "payment",
      conflicts,
    ),
  };
  return { merged, conflicts };
}

export function needsUpload(localRev, remoteRev) {
  return !remoteRev || localRev !== remoteRev;
}
