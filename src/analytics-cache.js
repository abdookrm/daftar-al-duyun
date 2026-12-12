import { STORAGE_NAMESPACE } from "./build-info.js";

const MEMORY_LIMIT = 24;
const PERSIST_LIMIT = 8;
const STORAGE_KEY = `${STORAGE_NAMESPACE}:analytics-cache:v2`;

const memory = new Map();

const storage = () => {
  try {
    return typeof globalThis !== "undefined" ? globalThis.localStorage : null;
  } catch (error) {
    return null;
  }
};

const hash = (value) => {
  let result = 2166136261;
  const text = String(value || "");
  for (let index = 0; index < text.length; index += 1) {
    result ^= text.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(36);
};

const readPersisted = () => {
  const store = storage();
  if (!store) return {};
  try {
    const parsed = JSON.parse(store.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    return {};
  }
};

const writePersisted = (entries) => {
  const store = storage();
  if (!store) return;
  try {
    const keys = Object.keys(entries).slice(-PERSIST_LIMIT);
    const trimmed = Object.fromEntries(keys.map((key) => [key, entries[key]]));
    store.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch (error) {
    // Cache failures must never affect the statistics screen.
  }
};

export const analyticsSignature = (value) => hash(value);

export const analyticsCacheKey = (signature, options = {}) =>
  [
    hash(signature),
    options.period || "month",
    options.anchor || "",
    options.lang || "ar",
    options.topLimit || 7,
    options.today || "",
    options.includeWindows === false ? 0 : 1,
    options.scope || "full",
  ].join(":");

export function getCachedAnalytics(signature, options, compute) {
  const key = analyticsCacheKey(signature, options);
  if (memory.has(key)) return memory.get(key);
  const persisted = readPersisted();
  if (Object.prototype.hasOwnProperty.call(persisted, key)) {
    memory.set(key, persisted[key]);
    if (memory.size > MEMORY_LIMIT)
      memory.delete(memory.keys().next().value);
    return persisted[key];
  }
  const value = compute();
  memory.set(key, value);
  if (memory.size > MEMORY_LIMIT)
    memory.delete(memory.keys().next().value);
  persisted[key] = value;
  writePersisted(persisted);
  return value;
}

export function clearAnalyticsCache() {
  memory.clear();
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch (error) {}
}

export const analyticsCacheSize = () => memory.size;
