import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

export const DELTA_FORMAT = "daftar-al-duyun-delta";
export const DELTA_VERSION = 1;
export const TOMBSTONE_KIND = "syncTombstones";

const CONTACT_FIELDS = ["n", "ph", "archived", "archivedAt"];
const DEBT_FIELDS = [
  "debtor",
  "desc",
  "cat",
  "ao",
  "di",
  "due",
  "settled",
  "closed",
  "writeOff",
];
const PAYMENT_FIELDS = ["a", "dt", "at", "r", "n", "ty", "pm"];
const SYNCED_SETTINGS = ["currency"];
export const MONEY_FIELDS = new Set([
  "ao",
  "a",
  "settled",
  "closed",
  "writeOff",
]);

const ENTITY = {
  contacts: { prefix: "c", type: "contact", fields: CONTACT_FIELDS },
  debts: { prefix: "d", type: "debt", fields: DEBT_FIELDS },
  pays: { prefix: "p", type: "payment", fields: PAYMENT_FIELDS },
};

const randomId = (prefix) => {
  const uuid =
    globalThis.crypto?.randomUUID?.() ||
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
      const value = Math.floor(Math.random() * 16);
      return (char === "x" ? value : (value & 0x3) | 0x8).toString(16);
    });
  return `${prefix}_${uuid}`;
};

export const newSyncId = (prefix = "op") => randomId(prefix);

export const canonicalJson = (value) => {
  if (Array.isArray(value))
    return `[${value.map((entry) => canonicalJson(entry)).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value ?? null);
};

export const hashJson = (value) =>
  bytesToHex(sha256(utf8ToBytes(canonicalJson(value))));

const clone = (value) =>
  value && typeof value === "object"
    ? JSON.parse(JSON.stringify(value))
    : value;

const list = (value) => (Array.isArray(value) ? value : []);

export const ensureRecordUuids = (
  state,
  { createId = newSyncId, now = new Date().toISOString() } = {},
) => {
  if (!state || typeof state !== "object") return state;
  for (const [collection, meta] of Object.entries(ENTITY)) {
    state[collection] = list(state[collection]).map((entry) => {
      if (!entry || typeof entry !== "object") return entry;
      if (entry.u) return entry;
      return {
        ...entry,
        u: createId(meta.prefix),
        updatedAt: entry.updatedAt || now,
      };
    });
  }
  return state;
};

const byUuid = (records) => {
  const map = new Map();
  for (const record of list(records)) {
    if (record?.u) map.set(String(record.u), record);
  }
  return map;
};

const pick = (record, fields) => {
  const out = {};
  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(record, field))
      out[field] = clone(record[field]);
  }
  return out;
};

const same = (left, right) =>
  canonicalJson(left ?? null) === canonicalJson(right ?? null);

const changedPatch = (before, after, fields) => {
  const patch = {};
  for (const field of fields) {
    if (!same(before?.[field], after?.[field]))
      patch[field] = clone(after?.[field]);
  }
  return patch;
};

const contactUuidById = (state) => {
  const map = new Map();
  for (const contact of list(state.contacts)) {
    if (contact?.u) map.set(Number(contact.id), String(contact.u));
  }
  return map;
};

const debtUuidById = (state) => {
  const map = new Map();
  for (const debt of list(state.debts)) {
    if (debt?.u) map.set(Number(debt.id), String(debt.u));
  }
  return map;
};

const mapDebtPayload = (debt, contactIds) => {
  const payload = pick(debt, DEBT_FIELDS);
  const contact = contactIds.get(Number(debt.c));
  if (contact) payload.contactUuid = contact;
  return payload;
};

const mapPaymentPayload = (payment, debtIds) => {
  const payload = pick(payment, PAYMENT_FIELDS);
  const debt = debtIds.get(Number(payment.d));
  if (debt) payload.debtUuid = debt;
  return payload;
};

const op = ({ type, entityUuid, patch, payload, baseRevision, at, opId }) => ({
  opId: opId || newSyncId("op"),
  type,
  entityUuid,
  ...(patch ? { patch } : {}),
  ...(payload ? { payload } : {}),
  baseRevision: Math.max(0, Number(baseRevision) || 0),
  at: at || new Date().toISOString(),
});

export const diffStates = (
  before,
  after,
  {
    baseRevision = 0,
    at = new Date().toISOString(),
    createId = newSyncId,
  } = {},
) => {
  if (!before || !after) return [];
  ensureRecordUuids(before, { createId, now: at });
  ensureRecordUuids(after, { createId, now: at });

  const ops = [];
  const beforeContacts = byUuid(before.contacts);
  const afterContacts = byUuid(after.contacts);
  const beforeDebts = byUuid(before.debts);
  const afterDebts = byUuid(after.debts);
  const beforePays = byUuid(before.pays);
  const afterPays = byUuid(after.pays);
  const afterContactIds = contactUuidById(after);
  const afterDebtIds = debtUuidById(after);

  for (const [uuid, contact] of afterContacts) {
    const previous = beforeContacts.get(uuid);
    if (!previous) {
      ops.push(
        op({
          type: "contact.create",
          entityUuid: uuid,
          payload: pick(contact, CONTACT_FIELDS),
          baseRevision,
          at,
        }),
      );
      continue;
    }
    const patch = changedPatch(previous, contact, CONTACT_FIELDS);
    if (Object.keys(patch).length)
      ops.push(
        op({
          type: "contact.update",
          entityUuid: uuid,
          patch,
          baseRevision,
          at,
        }),
      );
  }
  for (const uuid of beforeContacts.keys()) {
    if (afterContacts.has(uuid)) continue;
    ops.push(
      op({
        type: "contact.delete",
        entityUuid: uuid,
        payload: { deletedAt: at },
        baseRevision,
        at,
      }),
    );
  }

  for (const [uuid, debt] of afterDebts) {
    const previous = beforeDebts.get(uuid);
    if (!previous) {
      ops.push(
        op({
          type: "debt.create",
          entityUuid: uuid,
          payload: mapDebtPayload(debt, afterContactIds),
          baseRevision,
          at,
        }),
      );
      continue;
    }
    const patch = changedPatch(previous, debt, DEBT_FIELDS);
    if (!same(previous.c, debt.c)) {
      const contactUuid = afterContactIds.get(Number(debt.c));
      if (contactUuid) patch.contactUuid = contactUuid;
    }
    if (Object.keys(patch).length)
      ops.push(
        op({
          type: "debt.update",
          entityUuid: uuid,
          patch,
          baseRevision,
          at,
        }),
      );
  }
  for (const uuid of beforeDebts.keys()) {
    if (afterDebts.has(uuid)) continue;
    ops.push(
      op({
        type: "debt.delete",
        entityUuid: uuid,
        payload: { deletedAt: at },
        baseRevision,
        at,
      }),
    );
  }

  for (const [uuid, payment] of afterPays) {
    const previous = beforePays.get(uuid);
    if (!previous) {
      ops.push(
        op({
          type: "payment.create",
          entityUuid: uuid,
          payload: mapPaymentPayload(payment, afterDebtIds),
          baseRevision,
          at,
        }),
      );
      continue;
    }
    const patch = changedPatch(previous, payment, PAYMENT_FIELDS);
    if (!same(previous.d, payment.d)) {
      const debtUuid = afterDebtIds.get(Number(payment.d));
      if (debtUuid) patch.debtUuid = debtUuid;
    }
    if (Object.keys(patch).length)
      ops.push(
        op({
          type: "payment.update",
          entityUuid: uuid,
          patch,
          baseRevision,
          at,
        }),
      );
  }
  for (const uuid of beforePays.keys()) {
    if (afterPays.has(uuid)) continue;
    ops.push(
      op({
        type: "payment.delete",
        entityUuid: uuid,
        payload: { deletedAt: at },
        baseRevision,
        at,
      }),
    );
  }

  const beforeSettings = before.settings || {};
  const afterSettings = after.settings || {};
  const settingsPatch = changedPatch(
    beforeSettings,
    afterSettings,
    SYNCED_SETTINGS,
  );
  if (Object.keys(settingsPatch).length)
    ops.push(
      op({
        type: "settings.update",
        entityUuid: "settings",
        patch: settingsPatch,
        baseRevision,
        at,
      }),
    );

  return ops;
};

const nextId = (state) => {
  const current = Math.max(1, Number(state.nid) || 1);
  state.nid = current + 1;
  return current;
};

const addTombstone = (state, kind, uuid, at, deviceId) => {
  const tombstones = list(state[TOMBSTONE_KIND]);
  if (tombstones.some((entry) => entry.kind === kind && entry.uuid === uuid))
    return;
  state[TOMBSTONE_KIND] = [
    ...tombstones,
    {
      kind,
      uuid,
      deletedAt: at || new Date().toISOString(),
      deviceId: String(deviceId || ""),
    },
  ];
};

const removeTombstone = (state, kind, uuid) => {
  state[TOMBSTONE_KIND] = list(state[TOMBSTONE_KIND]).filter(
    (entry) => !(entry.kind === kind && entry.uuid === uuid),
  );
};

const collectionFor = (kind) =>
  kind === "contact" ? "contacts" : kind === "debt" ? "debts" : "pays";

const applyCreate = (state, op, at) => {
  const [kind] = String(op.type || "").split(".");
  const collection = collectionFor(kind);
  if (!ENTITY[collection])
    return { applied: false, conflict: { reason: "unknown-entity", op } };
  const payload = clone(op.payload || {});
  if (kind === "debt") {
    const contact = list(state.contacts).find(
      (entry) => entry.u === payload.contactUuid,
    );
    if (!contact)
      return { applied: false, conflict: { reason: "missing-contact", op } };
    payload.c = contact.id;
  }
  if (kind === "payment") {
    const debt = list(state.debts).find(
      (entry) => entry.u === payload.debtUuid,
    );
    if (!debt)
      return { applied: false, conflict: { reason: "missing-debt", op } };
    payload.d = debt.id;
  }
  delete payload.contactUuid;
  delete payload.debtUuid;

  const existing = list(state[collection]).find(
    (entry) => entry.u === op.entityUuid,
  );
  if (existing) {
    if (existing.deletedAt) {
      removeTombstone(state, kind, op.entityUuid);
      Object.assign(existing, payload, {
        u: op.entityUuid,
        deletedAt: "",
        updatedAt: at,
      });
      return { applied: true };
    }
    return { applied: false, duplicate: true };
  }

  const record = {
    ...payload,
    id: nextId(state),
    u: op.entityUuid,
    updatedAt: at,
  };
  state[collection] = [...list(state[collection]), record];
  removeTombstone(state, kind, op.entityUuid);
  return { applied: true };
};

const applyUpdate = (state, op, at) => {
  const [kind] = String(op.type || "").split(".");
  const collection = collectionFor(kind);
  const record = list(state[collection]).find(
    (entry) => entry.u === op.entityUuid,
  );
  if (!record)
    return { applied: false, conflict: { reason: "missing-record", op } };
  if (record.deletedAt)
    return { applied: false, conflict: { reason: "deleted-record", op } };
  const patch = clone(op.patch || {});
  if (kind === "debt" && patch.contactUuid) {
    const contact = list(state.contacts).find(
      (entry) => entry.u === patch.contactUuid,
    );
    if (!contact)
      return { applied: false, conflict: { reason: "missing-contact", op } };
    patch.c = contact.id;
    delete patch.contactUuid;
  }
  if (kind === "payment" && patch.debtUuid) {
    const debt = list(state.debts).find((entry) => entry.u === patch.debtUuid);
    if (!debt)
      return { applied: false, conflict: { reason: "missing-debt", op } };
    patch.d = debt.id;
    delete patch.debtUuid;
  }
  Object.assign(record, patch, { updatedAt: at });
  return { applied: true };
};

const applyDelete = (state, op, at, deviceId) => {
  const [kind] = String(op.type || "").split(".");
  const collection = collectionFor(kind);
  const before = list(state[collection]).length;
  state[collection] = list(state[collection]).filter(
    (entry) => entry.u !== op.entityUuid,
  );
  addTombstone(state, kind, op.entityUuid, at, deviceId);
  return { applied: state[collection].length !== before };
};

export const applyOps = (
  state,
  ops,
  { deviceId = "", now = new Date().toISOString() } = {},
) => {
  const applied = [];
  const conflicts = [];
  let queue = list(ops).filter((entry) => entry?.type);

  const run = (entry) => {
    const [kind, action] = String(entry.type).split(".");
    const at = String(entry.at || now);
    if (kind === "settings" && action === "update") {
      state.settings = {
        ...(state.settings || {}),
        ...clone(entry.patch || {}),
      };
      applied.push(entry.opId);
      return { done: true };
    }
    if (action === "create") {
      const result = applyCreate(state, entry, at);
      if (result.applied) applied.push(entry.opId);
      else if (result.conflict)
        return { done: false, conflict: result.conflict };
      return { done: true };
    }
    if (action === "update") {
      const result = applyUpdate(state, entry, at);
      if (result.applied) applied.push(entry.opId);
      else if (result.conflict)
        return { done: false, conflict: result.conflict };
      return { done: true };
    }
    if (action === "delete") {
      const result = applyDelete(state, entry, at, deviceId);
      applied.push(entry.opId);
      if (!result.applied)
        conflicts.push({ reason: "already-deleted", op: entry });
      return { done: true };
    }
    return { done: true };
  };

  for (let pass = 0; pass < 3 && queue.length; pass += 1) {
    const deferred = [];
    for (const entry of queue) {
      const result = run(entry);
      if (!result.done) deferred.push({ entry, conflict: result.conflict });
    }
    queue = deferred.map((entry) => entry.entry);
    if (pass === 2) conflicts.push(...deferred.map((entry) => entry.conflict));
  }
  return { state, applied, conflicts };
};

export const buildDelta = ({
  ledgerId,
  deviceId,
  baseRevision,
  revision,
  ops,
  prevHash = "",
  at = new Date().toISOString(),
}) => {
  const body = {
    format: DELTA_FORMAT,
    version: DELTA_VERSION,
    ledgerId: String(ledgerId || ""),
    deviceId: String(deviceId || ""),
    baseRevision: Math.max(0, Number(baseRevision) || 0),
    revision: Math.max(1, Number(revision) || 1),
    ops: list(ops),
    prevHash: String(prevHash || ""),
    at,
  };
  return { ...body, hash: hashJson(body) };
};

export const verifyDelta = (delta) => {
  if (!delta || delta.format !== DELTA_FORMAT) return false;
  if (Number(delta.version) !== DELTA_VERSION) return false;
  const { hash, ...body } = delta;
  return hash === hashJson(body);
};

export const opTouchesMoney = (entry) => {
  if (!entry) return false;
  if (entry.type === "payment.create" || entry.type === "payment.delete")
    return true;
  return Object.keys(entry.patch || {}).some((field) =>
    MONEY_FIELDS.has(field),
  );
};

export const opFields = (entry) => Object.keys(entry?.patch || {});

export const createConflict = ({
  entityUuid,
  fields,
  local,
  remote,
  reason = "overlap",
  severity = "money",
}) => ({
  entityUuid,
  fields,
  local,
  remote,
  reason,
  severity,
  at: new Date().toISOString(),
});

export { ENTITY, SYNCED_SETTINGS };
