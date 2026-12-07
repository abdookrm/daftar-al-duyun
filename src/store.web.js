const KEY = 'daftar-al-duyun:data';
const BAK = `${KEY}:backup`;

export const empty = () => ({ contacts: [], debts: [], pays: [], nid: 1, ts: 0, dirty: false });

function migrate(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.customers)) {
    return { ...empty(), ...(d && typeof d === 'object' ? d : {}) };
  }
  const s = empty();
  s.nid = d.nid || 1;
  s.ts = d.ts || 0;
  const tx = Array.isArray(d.tx) ? d.tx : [];
  d.customers.forEach(c => {
    s.contacts.push({ id: c.id, n: c.n, u: c.u });
    const ts = tx.filter(t => t.c === c.id);
    if (!ts.length) return;
    const b = ts.reduce((a, t) => a + t.a, 0);
    const debtor = b >= 0 ? 1 : 0;
    const id = s.nid++;
    s.debts.push({ id, c: c.id, debtor, desc: '', ao: 0, di: ts[0].d, due: '', settled: false });
    ts.forEach(t => s.pays.push({ id: s.nid++, d: id, a: t.a * (debtor ? 1 : -1), dt: t.d, r: t.r || '', n: t.n || '', ty: t.a * (debtor ? 1 : -1) > 0 ? 3 : 0 }));
  });
  return s;
}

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
      const state = migrate(JSON.parse(raw));
      primaryOk = true;
      return { state, error: null, recovered: false };
    } catch (e) {
      primaryOk = false;
      const bak = store?.getItem(BAK);
      if (bak) {
        try {
          return { state: migrate(JSON.parse(bak)), error: 'primary', recovered: true };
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
    data = JSON.stringify(S);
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
