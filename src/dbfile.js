import * as SQLite from 'expo-sqlite';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DP from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import { normalizeState } from './state';
import { localDateKey } from './format';
import { mapLegacyTables, legacyTableNames } from './legacy';
import { isSqliteBytes } from './dbfile-core';

const B64 = FS.EncodingType?.Base64 || 'base64';
const ms = x => {
  if (!x || String(x) === '0') return null;
  const d = typeof x === 'number' || /^\d+$/.test(String(x)) ? new Date(Number(x)) : new Date(String(x));
  return Number.isNaN(d.getTime()) ? null : String(d.getTime());
};
const SCHEMA = `CREATE TABLE android_metadata (locale TEXT);INSERT INTO android_metadata VALUES('en_SD');
CREATE TABLE debts(_id integer primary key autoincrement, uuid TEXT, contact_uuid TEXT, name TEXT, description TEXT, category TEXT, currency TEXT, amount_owed TEXT, amount_paid TEXT, balance TEXT, date_incurred TEXT, date_due TEXT, event_id INTEGER, date_closed TEXT, debtor TEXT, settled TEXT, write_off_date TEXT, write_off_reason TEXT );
CREATE TABLE contacts( _id integer primary key autoincrement, contact_uuid TEXT, image_uri TEXT, name TEXT, phone TEXT, archived TEXT, deleted_at TEXT, archived_at TEXT );
CREATE TABLE payments(payment_id TEXT primary key, debt_id_fk TEXT, payment_date TEXT, amount TEXT, description TEXT, type TEXT, method TEXT);
CREATE TABLE namePivot( _id integer primary key autoincrement, name TEXT, contact_uuid_fk TEXT, currency TEXT, amount_owed_to_me TEXT, amount_owed_by_me TEXT, amount_difference TEXT );
CREATE TABLE installments( _id integer primary key autoincrement, debt_uuid TEXT, due_date TEXT, amount TEXT, paid TEXT, created_at TEXT );
CREATE TABLE attachments( _id integer primary key autoincrement, debt_uuid TEXT, name TEXT, mime_type TEXT, size INTEGER, path TEXT, created_at TEXT );
CREATE TABLE invoices( _id integer primary key autoincrement, invoice_uuid TEXT, contact_uuid TEXT, currency TEXT, total TEXT, status TEXT, issued_at TEXT, due_at TEXT );
PRAGMA user_version=9;`;

const toB64 = bytes => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += alphabet[(n >> 18) & 63] + alphabet[(n >> 12) & 63]
      + (i + 1 < bytes.length ? alphabet[(n >> 6) & 63] : '=')
      + (i + 2 < bytes.length ? alphabet[n & 63] : '=');
  }
  return out;
};

const fromB64 = value => {
  const clean = String(value || '').replace(/\s/g, '');
  const binary = globalThis.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};
const step = async (name, fn) => {
  try { return await fn(); } catch (e) { throw new Error(`${name}: ${e.message || e}`); }
};

export async function importDb(sourceUri) {
  let uri = sourceUri;
  if (!uri) {
    const result = await DP.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return null;
    uri = result.assets?.[0]?.uri;
  }
  if (!uri) return null;
  const bytes = await step('قراءة الملف', async () => fromB64(await FS.readAsStringAsync(uri, { encoding: B64 })));
  if (!isSqliteBytes(bytes)) throw new Error('الملف ليس قاعدة SQLite صحيحة');
  const db = await step('فتح القاعدة', () => SQLite.deserializeDatabaseAsync(bytes));
  try {
    const q = query => step('قراءة الجداول', () => db.getAllAsync(query));
    const tableNames = (
      await q("select name from sqlite_master where type='table'")
    ).map(row => String(row.name));
    const knownTables = new Set(
      Object.values(legacyTableNames).flat().map(name => name.toLowerCase()),
    );
    const rows = {};
    const columns = {};
    for (const table of tableNames) {
      const key = table.toLowerCase();
      if (!knownTables.has(key)) continue;
      const quoted = `"${table.replace(/"/g, '""')}"`;
      columns[key] = (
        await q(`PRAGMA table_info(${quoted})`)
      ).map(column => String(column.name).toLowerCase());
      rows[key] = await q(`select * from ${quoted}`);
    }
    const check = await step('فحص سلامة القاعدة', () => db.getFirstAsync('PRAGMA quick_check'));
    if (check && String(check.quick_check || '').toLowerCase() !== 'ok')
      throw new Error('قاعدة البيانات تحتوي تلفًا، ولم يتم استيرادها');

    const mapped = mapLegacyTables({ tables: tableNames, rows, columns });
    if (!mapped)
      throw new Error(
        `لم يتعرف المحول على جداول قاعدة البيانات. الجداول الموجودة: ${tableNames.join(', ') || 'لا يوجد'}`,
      );
    return { ...mapped.state, warnings: mapped.warnings, adapter: mapped.adapter };
  } finally {
    await db.closeAsync();
  }
}

export async function exportDb(input, dialogTitle = 'تصدير قاعدة بيانات دفتر الديون') {
  const state = normalizeState(input);
  const currency = /^[A-Z]{3}$/.test(String(state.settings?.currency || '').toUpperCase())
    ? String(state.settings.currency).toUpperCase()
    : 'SDG';
  const allIds = [
    ...state.contacts.map(contact => contact.id),
    ...state.debts.map(debt => debt.id),
    ...state.pays.map(payment => payment.id),
  ];
  if (new Set(allIds).size !== allIds.length)
    throw new Error('توجد معرفات مكررة في البيانات؛ لم يتم التصدير لحماية البيانات.');
  const contactIds = new Set(state.contacts.map(contact => contact.id));
  const debtIds = new Set(state.debts.map(debt => debt.id));
  if (state.debts.some(debt => !contactIds.has(debt.c)))
    throw new Error('يوجد دين مرتبط بزبون غير موجود؛ لم يتم التصدير لحماية البيانات.');
  if (state.pays.some(payment => !debtIds.has(payment.d)))
    throw new Error('توجد دفعة مرتبطة بدين غير موجود؛ لم يتم التصدير لحماية البيانات.');
  const db = await step('إنشاء قاعدة البيانات', () => SQLite.openDatabaseAsync(':memory:'));
  try {
    await step('إنشاء الجداول', () => db.execAsync(SCHEMA));
    const id = () => Crypto.randomUUID();
    const balances = {}, contactUuids = {}, debtUuids = {}, pivots = {};
    const todayKey = localDateKey();
    state.pays.forEach(p => { balances[p.d] = (balances[p.d] || 0) + p.a; });
    await step('كتابة البيانات', () => db.withTransactionAsync(async () => {
      for (const contact of state.contacts) {
        const uuid = contact.u || id();
        contactUuids[contact.id] = uuid;
        await db.runAsync('INSERT INTO contacts(contact_uuid,name,phone,archived,deleted_at,archived_at) VALUES(?,?,?,?,?,?)', [uuid, contact.n, contact.ph || null, contact.archived ? '1' : '0', contact.deletedAt || null, contact.archivedAt || null]);
      }
      for (const debt of state.debts) {
        const uuid = debt.u || id();
        const writeOffDate = String(debt.writeOff?.date || '').slice(0, 10);
        const writtenOff = Boolean(debt.writeOff) && (!writeOffDate || writeOffDate <= todayKey);
        const balance = writtenOff ? 0 : (debt.ao || 0) + (balances[debt.id] || 0);
        debtUuids[debt.id] = uuid;
        const pivot = pivots[debt.c] || (pivots[debt.c] = { to: 0, by: 0 });
        if (debt.debtor) pivot.to += balance; else pivot.by += balance;
        await db.runAsync(
          "INSERT INTO debts(uuid,contact_uuid,description,category,currency,amount_owed,balance,date_incurred,date_due,date_closed,debtor,settled,write_off_date,write_off_reason) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          [uuid, contactUuids[debt.c], debt.desc || null, debt.cat || null, currency, String(debt.ao || 0), String(balance), ms(debt.di), ms(debt.due), ms(debt.closed), debt.debtor ? '1' : '0', debt.settled ? '1' : '0', debt.writeOff ? ms(writeOffDate) : null, debt.writeOff?.reason || null]
        );
      }
      for (const payment of state.pays) {
        if (debtUuids[payment.d]) await db.runAsync('INSERT INTO payments VALUES(?,?,?,?,?,?,?)', [id(), debtUuids[payment.d], ms(payment.at || payment.dt), String(payment.a), payment.n || payment.r || '', String(payment.ty ?? (payment.a > 0 ? 3 : 0)), payment.pm || null]);
      }
      for (const contact of state.contacts) {
        const pivot = pivots[contact.id];
        if (pivot && (pivot.to || pivot.by)) await db.runAsync("INSERT INTO namePivot(contact_uuid_fk,currency,amount_owed_to_me,amount_owed_by_me,amount_difference) VALUES(?,?,?,?,?)", [contactUuids[contact.id], currency, pivot.to.toFixed(2), pivot.by.toFixed(2), (pivot.to - pivot.by).toFixed(2)]);
      }
    }));
    const check = await step('فحص سلامة القاعدة', () => db.getFirstAsync('PRAGMA quick_check'));
    if (check && String(check.quick_check || '').toLowerCase() !== 'ok')
      throw new Error('قاعدة البيانات الناتجة تحتوي تلفًا، ولم يتم تصديرها');
    const bytes = await step('تجهيز الملف', () => db.serializeAsync());
    if (!bytes?.length) throw new Error('ملف قاعدة البيانات فارغ');
    const name = `DebtDB-v9--${new Date().toISOString().slice(2, 19).replace('T', '_').replace(/:/g, '-')}.db`;
    const uri = `${FS.cacheDirectory}${name}`;
    await step('حفظ الملف', () => FS.writeAsStringAsync(uri, toB64(bytes), { encoding: B64 }));
    const info = await step('التحقق من الملف', () => FS.getInfoAsync(uri));
    if (!info.exists || !info.size) throw new Error('تعذّر إنشاء ملف قاعدة البيانات');
    if (FS.StorageAccessFramework?.requestDirectoryPermissionsAsync) {
      const permission = await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (permission.granted) {
        const target = await step('اختيار مكان الحفظ', () => FS.StorageAccessFramework.createFileAsync(permission.directoryUri, name, 'application/octet-stream'));
        await step('نسخ الملف إلى المكان المختار', () => FS.writeAsStringAsync(target, toB64(bytes), { encoding: B64 }));
        return { name, uri: target, location: 'المجلد الذي اخترته في الهاتف' };
      }
    }
    if (!(await Sharing.isAvailableAsync())) throw new Error('مشاركة الملفات غير متاحة على هذا الجهاز');
    await Sharing.shareAsync(uri, { mimeType: 'application/octet-stream', dialogTitle });
    return { name, uri, location: `مجلد التخزين المؤقت للتطبيق: ${uri}` };
  } finally {
    await db.closeAsync();
  }
}
