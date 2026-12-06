const KEY = 'daftar-al-duyun:data';

export const empty = () => ({ contacts: [], debts: [], pays: [], nid: 1, ts: 0, dirty: false });

function migrate(d) {
  if (!d?.customers) return { ...empty(), ...(d || {}) };
  const s = empty();
  s.nid = d.nid || 1;
  s.ts = d.ts || 0;
  d.customers.forEach(c => {
    s.contacts.push({ id: c.id, n: c.n, u: c.u });
    const ts = d.tx.filter(t => t.c === c.id);
    if (!ts.length) return;
    const b = ts.reduce((a, t) => a + t.a, 0);
    const debtor = b >= 0 ? 1 : 0;
    const id = s.nid++;
    s.debts.push({ id, c: c.id, debtor, desc: '', ao: 0, di: ts[0].d, due: '', settled: false });
    ts.forEach(t => s.pays.push({ id: s.nid++, d: id, a: t.a * (debtor ? 1 : -1), dt: t.d, r: t.r || '', n: t.n || '', ty: t.a * (debtor ? 1 : -1) > 0 ? 3 : 0 }));
  });
  return s;
}

export async function load() {
  try {
    return migrate(JSON.parse(globalThis.localStorage?.getItem(KEY) || 'null'));
  } catch (e) {
    return empty();
  }
}

export const persist = S => {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(S));
  } catch (e) {}
};
