import { empty, normalizeState } from './state';

export { empty };

const KEY = 'daftar-al-duyun:data';
const BAK = `${KEY}:backup`;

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
      primaryOk = true;
      return { state, error: null, recovered: false };
    } catch (e) {
      primaryOk = false;
      const bak = store?.getItem(BAK);
      if (bak) {
        try {
          return { state: normalizeState(JSON.parse(bak)), error: 'primary', recovered: true };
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
    data = JSON.stringify(normalizeState(S));
  } catch (e) {
    return Promise.reject(e);
  }
  try {
    const store = globalThis.localStorage;
    if (!store) return Promise.resolve();
    if (primaryOk) {
      const prev = store.getItem(KEY);
      if (prev) store.setItem(BAK, prev);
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
  store.setItem(`${KEY}:${tag}`, JSON.stringify(state));
  return `متصفحك (localStorage: ${KEY}:${tag})`;
}
