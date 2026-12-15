import { newSyncId } from "./delta-core.js";

const list = (value) => (Array.isArray(value) ? value : []);
const clone = (value) =>
  value && typeof value === "object"
    ? JSON.parse(JSON.stringify(value))
    : value;
const byteSize = (value) => {
  try {
    return JSON.stringify(value).length;
  } catch (error) {
    return 0;
  }
};

const entityOf = (entry) => String(entry?.entityUuid || "");
const actionOf = (entry) => String(entry?.type || "").split(".")[1] || "";
const kindOf = (entry) => String(entry?.type || "").split(".")[0] || "";

const mergePatch = (left, right) => ({
  ...(left || {}),
  ...(right || {}),
});

export const coalesceOps = (ops) => {
  const result = [];
  const index = new Map();

  for (const raw of list(ops)) {
    if (!raw || !raw.type) continue;
    const entry = { ...clone(raw), opId: raw.opId || newSyncId("op") };
    const key = entityOf(entry);
    const currentIndex = index.get(key);
    if (currentIndex == null) {
      index.set(key, result.length);
      result.push(entry);
      continue;
    }

    const current = result[currentIndex];
    const currentAction = actionOf(current);
    const nextAction = actionOf(entry);
    const sameKind = kindOf(current) === kindOf(entry);

    if (!sameKind || !key) {
      index.set(key, result.length);
      result.push(entry);
      continue;
    }

    if (currentAction === "create" && nextAction === "update") {
      current.payload = mergePatch(current.payload, entry.patch);
      current.at = entry.at || current.at;
      continue;
    }
    if (currentAction === "update" && nextAction === "update") {
      current.patch = mergePatch(current.patch, entry.patch);
      current.at = entry.at || current.at;
      continue;
    }
    if (currentAction === "create" && nextAction === "delete") {
      result.splice(currentIndex, 1);
      index.delete(key);
      for (let i = currentIndex; i < result.length; i += 1)
        index.set(entityOf(result[i]), i);
      continue;
    }
    if (currentAction === "update" && nextAction === "delete") {
      result[currentIndex] = entry;
      continue;
    }
    if (currentAction === "delete" && nextAction === "create") {
      result[currentIndex] = entry;
      continue;
    }
    if (currentAction === "create" && nextAction === "create") {
      result[currentIndex] = entry;
      continue;
    }
    result.push(entry);
    index.set(key, result.length - 1);
  }

  return result;
};

export const createOutbox = ({
  ledgerId = "",
  deviceId = "",
  ops = [],
  lastRevision = 0,
  maxOps = 500,
  now = () => Date.now(),
} = {}) => {
  let state = {
    version: 1,
    ledgerId: String(ledgerId || ""),
    deviceId: String(deviceId || ""),
    lastRevision: Math.max(0, Number(lastRevision) || 0),
    ops: coalesceOps(ops),
  };

  // maxOps is a warning threshold: trimming here would silently lose unsynced edits.
  let overflow = false;
  const checkOverflow = () => {
    overflow = state.ops.length > maxOps;
  };
  checkOverflow();

  return {
    get ledgerId() {
      return state.ledgerId;
    },
    get deviceId() {
      return state.deviceId;
    },
    get lastRevision() {
      return state.lastRevision;
    },
    setLastRevision(value) {
      state.lastRevision = Math.max(0, Number(value) || 0);
    },
    add(incoming) {
      const additions = list(incoming).filter((entry) => entry?.type);
      if (!additions.length) return [];
      state.ops = coalesceOps([...state.ops, ...additions]);
      checkOverflow();
      return additions;
    },
    pending({ limit = 200, maxBytes = 512 * 1024, at = now() } = {}) {
      const ready = state.ops.filter(
        (entry) => Number(entry.nextAt || 0) <= Number(at),
      );
      const selected = [];
      let bytes = 0;
      for (const entry of ready) {
        if (selected.length >= limit) break;
        const size = byteSize(entry);
        if (selected.length && bytes + size > maxBytes) break;
        selected.push(entry);
        bytes += size;
      }
      return selected;
    },
    ack(opIds) {
      const ids = new Set(list(opIds).map(String));
      if (!ids.size) return 0;
      const before = state.ops.length;
      state.ops = state.ops.filter((entry) => !ids.has(String(entry.opId)));
      checkOverflow();
      return before - state.ops.length;
    },
    fail(opIds, { at = now(), baseDelay = 1000, maxDelay = 300000 } = {}) {
      const ids = new Set(list(opIds).map(String));
      if (!ids.size) return 0;
      let count = 0;
      state.ops = state.ops.map((entry) => {
        if (!ids.has(String(entry.opId))) return entry;
        count += 1;
        const attempts = Math.max(0, Number(entry.attempts) || 0) + 1;
        const delay = Math.min(
          maxDelay,
          baseDelay * Math.pow(2, Math.min(attempts, 8)),
        );
        return {
          ...entry,
          attempts,
          nextAt: Number(at) + delay + Math.floor(Math.random() * 250),
        };
      });
      return count;
    },
    rebase(baseRevision) {
      const value = Math.max(0, Number(baseRevision) || 0);
      state.lastRevision = value;
      state.ops = state.ops.map((entry) => ({
        ...entry,
        baseRevision: value,
      }));
    },
    removeWhere(predicate) {
      if (typeof predicate !== "function") return 0;
      const before = state.ops.length;
      state.ops = state.ops.filter((entry) => !predicate(entry));
      checkOverflow();
      return before - state.ops.length;
    },
    clear() {
      state.ops = [];
      checkOverflow();
    },
    get count() {
      return state.ops.length;
    },
    get bytes() {
      return byteSize(state.ops);
    },
    get overflow() {
      return overflow;
    },
    get dropped() {
      return 0;
    },
    hasPending() {
      return state.ops.length > 0;
    },
    snapshot() {
      return clone(state);
    },
    toJSON() {
      return clone(state);
    },
  };
};

export const outboxFromJSON = (raw, options = {}) => {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      parsed = null;
    }
  }
  const value = parsed && typeof parsed === "object" ? parsed : {};
  return createOutbox({
    ledgerId: value.ledgerId || options.ledgerId,
    deviceId: value.deviceId || options.deviceId,
    lastRevision: value.lastRevision,
    ops: value.ops,
    maxOps: options.maxOps,
    now: options.now,
  });
};
