import * as FS from 'expo-file-system/legacy';
import { empty, normalizeState } from './state';

export { empty };

const DIR = FS.documentDirectory || '';
const P = `${DIR}data.json`;
const TMP = `${DIR}data.json.tmp`;
const BAK = `${DIR}data.json.bak`;

// primaryOk يمنع استبدال النسخة الاحتياطية السليمة بملف تالف
let primaryOk = false;
let queue = Promise.resolve();

async function read(uri) {
  const info = await FS.getInfoAsync(uri);
  if (!info.exists) return { exists: false };
  try {
    return { exists: true, ok: true, state: normalizeState(JSON.parse(await FS.readAsStringAsync(uri))) };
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
    data = JSON.stringify(normalizeState(S));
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
