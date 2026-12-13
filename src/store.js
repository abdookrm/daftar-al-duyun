import * as FS from 'expo-file-system/legacy';
import { empty, fatalIntegrityIssues, normalizeState } from './state';
import { sanitizeStateForStorage } from './secret-sanitize';
import { localDateKey } from './format';
import { storageName } from './build-info';

export { empty };

const DIR = FS.documentDirectory || '';
const P = `${DIR}${storageName('data.json')}`;
const TMP = `${DIR}${storageName('data.json.tmp')}`;
const BAK = `${DIR}${storageName('data.json.bak')}`;
const AUTO_PREFIX = storageName('data-auto-');
const AUTO_RE = new RegExp(
  `^${AUTO_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\d{4}-\\d{2}-\\d{2}\\.json$`,
);
// primaryOk يمنع استبدال النسخة الاحتياطية السليمة بملف تالف
let primaryOk = false;
let queue = Promise.resolve();

async function read(uri) {
  const info = await FS.getInfoAsync(uri);
  if (!info.exists) return { exists: false };
  try {
    const state = normalizeState(JSON.parse(await FS.readAsStringAsync(uri)));
    if (fatalIntegrityIssues(state).length) return { exists: true, ok: false };
    return { exists: true, ok: true, state };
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
      await FS.moveAsync({
        from: P,
        to: `${DIR}${storageName(`data.corrupt-${Date.now()}.json`)}`,
      });
    }
  }
  await FS.moveAsync({ from: TMP, to: P });
  primaryOk = true;
}

export const persist = S => {
  let data;
  try {
    data = JSON.stringify(sanitizeStateForStorage(S));
  } catch (e) {
    return Promise.reject(e);
  }
  const run = queue.then(() => writeAtomic(data));
  queue = run.catch(() => {});
  return run;
};

export async function backup(state, tag = 'before-import') {
  const uri = `${DIR}${storageName(`data-${tag}.json`)}`;
  await FS.writeAsStringAsync(uri, JSON.stringify(sanitizeStateForStorage(state)));
  return uri;
}

export async function autoBackup(state) {
  if (!DIR || fatalIntegrityIssues(state).length) return null;
  const uri = `${DIR}${AUTO_PREFIX}${localDateKey()}.json`;
  await FS.writeAsStringAsync(uri, JSON.stringify(sanitizeStateForStorage(state)));
  const files = await FS.readDirectoryAsync(DIR).catch(() => []);
  const autoFiles = files.filter((name) => AUTO_RE.test(name)).sort();
  for (const name of autoFiles.slice(0, Math.max(0, autoFiles.length - 7)))
    await FS.deleteAsync(`${DIR}${name}`, { idempotent: true }).catch(() => {});
  return uri;
}

export async function listAutoBackups() {
  if (!DIR) return [];
  const files = await FS.readDirectoryAsync(DIR).catch(() => []);
  return files
    .filter((name) => AUTO_RE.test(name))
    .sort()
    .reverse()
    .map((name) => ({
      id: name,
      name,
      date: name.slice(AUTO_PREFIX.length, -5),
    }));
}

export async function restoreAutoBackup(id) {
  if (!DIR || !AUTO_RE.test(String(id))) throw new Error("نسخة احتياطية غير صالحة");
  const raw = await FS.readAsStringAsync(`${DIR}${id}`);
  return normalizeState(JSON.parse(raw));
}
