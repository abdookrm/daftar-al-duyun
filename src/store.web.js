import { empty, fatalIntegrityIssues, normalizeState } from './state.js';
import { sanitizeStateForStorage } from './secret-sanitize.js';
import { localDateKey } from './format.js';
import { STORAGE_NAMESPACE } from './build-info.js';

export { empty };

const KEY = `${STORAGE_NAMESPACE}:data`;
const BAK = `${KEY}:backup`;
const AUTO_PREFIX = `${KEY}:auto:`;
const AUTO_RE = new RegExp(
  `^${AUTO_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d{4}-\\d{2}-\\d{2}$`,
);
let primaryOk = false;

export async function load() {
  try {
    const store = globalThis.localStorage;
    const raw = store?.getItem(KEY);
    if (!raw) {
      primaryOk = false;
      return { state: empty(), error: null, recovered: false };
    }
    try {
      const state = normalizeState(JSON.parse(raw));
      if (fatalIntegrityIssues(state).length) throw new Error('integrity');
      primaryOk = true;
      return { state, error: null, recovered: false };
    } catch (e) {
      primaryOk = false;
      const bak = store?.getItem(BAK);
      if (bak) {
        try {
          const state = normalizeState(JSON.parse(bak));
          if (fatalIntegrityIssues(state).length) throw new Error('integrity');
          return { state, error: 'primary', recovered: true };
        } catch (e2) {}
      }
      return { state: empty(), error: 'unreadable', recovered: false };
    }
  } catch (e) {
    primaryOk = false;
    return { state: empty(), error: 'unreadable', recovered: false };
  }
}

export const persist = S => {
  let data;
  try {
    data = JSON.stringify(sanitizeStateForStorage(S));
  } catch (e) {
    return Promise.reject(e);
  }
  try {
    const store = globalThis.localStorage;
    if (!store) return Promise.resolve();
    const prev = store.getItem(KEY);
    if (primaryOk) {
      if (prev) store.setItem(BAK, prev);
    } else if (prev) {
      try {
        store.setItem(`${KEY}:corrupt`, prev);
      } catch (error) {}
    }
    store.setItem(KEY, data);
    primaryOk = true;
    return Promise.resolve();
  } catch (e) {
    return Promise.reject(e);
  }
};

export async function backup(state, tag = 'before-import') {
  const store = globalThis.localStorage;
  if (!store) return 'localStorage غير متاح';
  store.setItem(`${KEY}:${tag}`, JSON.stringify(sanitizeStateForStorage(state)));
  return `متصفحك (localStorage: ${KEY}:${tag})`;
}

export async function autoBackup(state) {
  const store = globalThis.localStorage;
  if (!store || fatalIntegrityIssues(state).length) return null;
  const key = `${AUTO_PREFIX}${localDateKey()}`;
  store.setItem(key, JSON.stringify(sanitizeStateForStorage(state)));
  const keys = Object.keys(store)
    .filter((name) => AUTO_RE.test(name))
    .sort();
  for (const name of keys.slice(0, Math.max(0, keys.length - 7)))
    store.removeItem(name);
  return key;
}

export async function listAutoBackups() {
  const store = globalThis.localStorage;
  if (!store) return [];
  return Object.keys(store)
    .filter((name) => AUTO_RE.test(name))
    .sort()
    .reverse()
    .map((name) => ({
      id: name,
      name,
      date: name.slice(AUTO_PREFIX.length),
    }));
}

export async function restoreAutoBackup(id) {
  const store = globalThis.localStorage;
  if (!store || !AUTO_RE.test(String(id)))
    throw new Error("نسخة احتياطية غير صالحة");
  const raw = store.getItem(String(id));
  if (!raw) throw new Error("النسخة الاحتياطية غير موجودة");
  return normalizeState(JSON.parse(raw));
}
