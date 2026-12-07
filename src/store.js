import * as FS from 'expo-file-system/legacy';

const DIR = FS.documentDirectory || '';
const P = `${DIR}data.json`;
const TMP = `${DIR}data.json.tmp`;
const BAK = `${DIR}data.json.bak`;

export const empty = () => ({ contacts: [], debts: [], pays: [], nid: 1, ts: 0, dirty: false });

const normalizeContacts = (contacts) =>
  (Array.isArray(contacts) ? contacts : []).map(c => ({
    ...(c || {}),
    ph: String(c?.ph || c?.phone || ''),
  }));

// ترحيل بيانات النسخة القديمة (زبائن + معاملات) إلى نموذج الديون
function migrate(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.customers)) {
    const s = { ...empty(), ...(d && typeof d === 'object' ? d : {}) };
    s.contacts = normalizeContacts(s.contacts);
    s.debts = Array.isArray(s.debts) ? s.debts : [];
    s.pays = Array.isArray(s.pays) ? s.pays : [];
    s.nid = Number(s.nid) || 1;
    return s;
  }
  const s = empty();
  s.nid = d.nid || 1;
  s.ts = d.ts || 0;
  const tx = Array.isArray(d.tx) ? d.tx : [];
  d.customers.forEach(c => {
    s.contacts.push({ id: c.id, n: c.n, ph: String(c.ph || c.phone || ''), u: c.u });
    const ts = tx.filter(t => t.c === c.id);
    if (!ts.length) return;
    const b = ts.reduce((a, t) => a + (Number(t.a) || 0), 0);
    const debtor = b >= 0 ? 1 : 0;
    const id = s.nid++;
    s.debts.push({ id, c: c.id, debtor, desc: '', ao: 0, di: ts[0].d, due: '', settled: false });
    ts.forEach(t => {
      const amount = Number(t.a) || 0;
      s.pays.push({ id: s.nid++, d: id, a: amount * (debtor ? 1 : -1), dt: t.d, r: t.r || '', n: t.n || '', ty: amount * (debtor ? 1 : -1) > 0 ? 3 : 0 });
    });
  });
  return s;
}

// primaryOk يمنع استبدال النسخة الاحتياطية السليمة بملف تالف
let primaryOk = false;
let queue = Promise.resolve();

async function read(uri) {
  const info = await FS.getInfoAsync(uri);
  if (!info.exists) return { exists: false };
  try {
    return { exists: true, ok: true, state: migrate(JSON.parse(await FS.readAsStringAsync(uri))) };
  } catch (e) {
    return { exists: true, ok: false };
  }
}

export async function load() {
  try {
    const primary = await read(P);
    if (primary.ok) {
      primaryOk = true;
      return { state: primary.state, error: null, recovered: false };
    }
    const backup = await read(BAK);
    primaryOk = false;
    if (backup.ok) return { state: backup.state, error: 'primary', recovered: true };
    return { state: empty(), error: primary.exists ? 'unreadable' : null, recovered: false };
  } catch (e) {
    primaryOk = false;
    return { state: empty(), error: 'unreadable', recovered: false };
  }
}

async function writeAtomic(data) {
  await FS.writeAsStringAsync(TMP, data);
  const info = await FS.getInfoAsync(P);
  if (info.exists) {
    if (primaryOk) {
      await FS.deleteAsync(BAK, { idempotent: true });
      await FS.moveAsync({ from: P, to: BAK });
    } else {
      await FS.moveAsync({ from: P, to: `${DIR}data.corrupt-${Date.now()}.json` });
    }
  }
  await FS.moveAsync({ from: TMP, to: P });
  primaryOk = true;
}

export const persist = S => {
  let data;
  try {
    data = JSON.stringify(S);
  } catch (e) {
    return Promise.reject(e);
  }
  const run = queue.then(() => writeAtomic(data));
  queue = run.catch(() => {});
  return run;
};

export async function backup(state, tag = 'before-import') {
  const uri = `${DIR}data-${tag}.json`;
  await FS.writeAsStringAsync(uri, JSON.stringify(state));
  return uri;
}
