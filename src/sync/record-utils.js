import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

const ENTITY = {
  contacts: { prefix: "c" },
  debts: { prefix: "d" },
  pays: { prefix: "p" },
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

export const ensureRecordUuids = (
  state,
  { createId = newSyncId, now = new Date().toISOString() } = {},
) => {
  if (!state || typeof state !== "object") return state;
  for (const [collection, meta] of Object.entries(ENTITY)) {
    state[collection] = (Array.isArray(state[collection])
      ? state[collection]
      : []
    ).map((entry) => {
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
