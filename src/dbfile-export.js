// Builds the SQLite rows written by exportDb. Pure so the export/import
// round-trip can be tested in Node: the same rows go through mapLegacyRows.
import { localDateKey } from "./format.js";
import { normalizeCurrencyCode } from "./currencies.js";

const money = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return String(Math.round(number * 100) / 100);
};

const stamp = (value) => {
  if (!value || String(value) === "0") return null;
  const date =
    typeof value === "number" || /^\d+$/.test(String(value))
      ? new Date(Number(value))
      : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : String(date.getTime());
};

const day = (value) => {
  const text = String(value || "").trim();
  if (!text || text === "0") return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(`${text}T00:00:00Z`)
    : stamp(text) != null
      ? new Date(Number(stamp(text)))
      : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
};

export const EXPORT_SCHEMAS = {
  8: `CREATE TABLE android_metadata (locale TEXT);INSERT INTO android_metadata VALUES('en_SD');
CREATE TABLE debts(_id integer primary key autoincrement, uuid TEXT, contact_uuid TEXT, name TEXT, description TEXT, currency TEXT, amount_owed TEXT, amount_paid TEXT, balance TEXT, date_incurred TEXT, date_due TEXT, event_id INTEGER, date_closed TEXT, debtor TEXT, settled TEXT );
CREATE TABLE contacts( _id integer primary key autoincrement, contact_uuid TEXT, image_uri TEXT, name TEXT );
CREATE TABLE payments(payment_id TEXT primary key, debt_id_fk TEXT, payment_date TEXT, amount TEXT, description TEXT, type TEXT);
CREATE TABLE namePivot( _id integer primary key autoincrement, name TEXT, contact_uuid_fk TEXT, currency TEXT, amount_owed_to_me TEXT, amount_owed_by_me TEXT, amount_difference TEXT );
PRAGMA user_version=8;`,
  9: `CREATE TABLE android_metadata (locale TEXT);INSERT INTO android_metadata VALUES('en_SD');
CREATE TABLE debts(_id integer primary key autoincrement, uuid TEXT, contact_uuid TEXT, name TEXT, description TEXT, category TEXT, currency TEXT, amount_owed TEXT, amount_paid TEXT, balance TEXT, date_incurred TEXT, date_due TEXT, event_id INTEGER, date_closed TEXT, debtor TEXT, settled TEXT, write_off_date TEXT, write_off_reason TEXT );
CREATE TABLE contacts( _id integer primary key autoincrement, contact_uuid TEXT, image_uri TEXT, name TEXT, phone TEXT, archived TEXT, deleted_at TEXT, archived_at TEXT );
CREATE TABLE payments(payment_id TEXT primary key, debt_id_fk TEXT, payment_date TEXT, amount TEXT, description TEXT, reference TEXT, type TEXT, method TEXT);
CREATE TABLE namePivot( _id integer primary key autoincrement, name TEXT, contact_uuid_fk TEXT, currency TEXT, amount_owed_to_me TEXT, amount_owed_by_me TEXT, amount_difference TEXT );
CREATE TABLE installments( _id integer primary key autoincrement, debt_uuid TEXT, due_date TEXT, amount TEXT, paid TEXT, created_at TEXT );
CREATE TABLE attachments( _id integer primary key autoincrement, debt_uuid TEXT, name TEXT, mime_type TEXT, size INTEGER, path TEXT, created_at TEXT );
CREATE TABLE invoices( _id integer primary key autoincrement, invoice_uuid TEXT, contact_uuid TEXT, currency TEXT, total TEXT, status TEXT, issued_at TEXT, due_at TEXT );
PRAGMA user_version=9;`,
};

// The v8 format the legacy app (Debt Manager) writes cannot carry these.
export const COMPAT_LOSSES = [
  "category",
  "writeOff",
  "phone",
  "archive",
  "paymentMethod",
  "paymentReference",
];

export const exportLedgerCurrency = (state, fallback = "SDG") =>
  normalizeCurrencyCode(state?.settings?.currency, fallback) || fallback;

export const debtCurrencyOf = (debt, ledgerCurrency) =>
  normalizeCurrencyCode(debt?.currency, ledgerCurrency) || ledgerCurrency;

/**
 * @param {object} state normalized app state
 * @param {{compat?: boolean, ids?: () => string, today?: string}} options
 *   compat writes the v8 schema and columns; ids supplies uuid values.
 */
export const buildExportRows = (
  state,
  { compat = false, ids = () => "", today = localDateKey() } = {},
) => {
  const legacy = Boolean(compat);
  const ledgerCurrency = exportLedgerCurrency(state);
  const contactUuids = {};
  const debtUuids = {};
  const paid = {};
  const pivots = new Map();
  const rows = { contacts: [], debts: [], payments: [], namePivot: [] };

  const pays = Array.isArray(state?.pays) ? state.pays : [];
  for (const payment of pays) {
    const key = String(payment?.d);
    paid[key] = (paid[key] || 0) + (Number(payment?.a) || 0);
  }

  for (const contact of Array.isArray(state?.contacts) ? state.contacts : []) {
    const uuid = contact.u || ids();
    contactUuids[contact.id] = uuid;
    rows.contacts.push(
      legacy
        ? { contact_uuid: uuid, name: contact.n || null }
        : {
            contact_uuid: uuid,
            name: contact.n || null,
            phone: contact.ph || null,
            archived: contact.archived ? "1" : "0",
            deleted_at: contact.deletedAt || null,
            archived_at: contact.archivedAt || null,
          },
    );
  }

  for (const debt of Array.isArray(state?.debts) ? state.debts : []) {
    const uuid = debt.u || ids();
    debtUuids[debt.id] = uuid;
    const currency = debtCurrencyOf(debt, ledgerCurrency);
    const writeOffDate = String(debt.writeOff?.date || "").slice(0, 10);
    const writtenOff =
      Boolean(debt.writeOff) && (!writeOffDate || writeOffDate <= today);
    const amountPaid = paid[String(debt.id)] || 0;
    const balance = writtenOff ? 0 : (Number(debt.ao) || 0) + amountPaid;
    const byCurrency = pivots.get(String(debt.c)) || new Map();
    const pivot = byCurrency.get(currency) || { to: 0, by: 0 };
    if (debt.debtor) pivot.to += balance;
    else pivot.by += balance;
    byCurrency.set(currency, pivot);
    pivots.set(String(debt.c), byCurrency);

    const base = {
      uuid,
      contact_uuid: contactUuids[debt.c] ?? null,
      description: debt.desc || null,
      currency,
      amount_owed: String(Number(debt.ao) || 0),
      amount_paid: money(amountPaid),
      balance: money(balance),
      date_incurred: stamp(debt.di),
      date_due: stamp(debt.due),
      date_closed: stamp(debt.closed),
      debtor: debt.debtor ? "1" : "0",
      settled: debt.settled ? "1" : "0",
    };
    rows.debts.push(
      legacy
        ? base
        : {
            ...base,
            category: debt.cat || null,
            write_off_date: day(writeOffDate),
            write_off_reason: debt.writeOff?.reason || null,
          },
    );
  }

  for (const payment of pays) {
    const debtUuid = debtUuids[payment.d];
    if (!debtUuid) continue;
    const note = payment.n || "";
    const reference = payment.r || "";
    const base = {
      payment_id: ids(),
      debt_id_fk: debtUuid,
      payment_date: stamp(payment.at || payment.dt),
      amount: String(Number(payment.a) || 0),
      // v8 has a single description column, so the note wins there and the
      // reference is reported as a compat loss.
      description: legacy ? note || reference || "" : note,
      type: String(Number(payment.ty ?? (payment.a > 0 ? 3 : 0))),
    };
    rows.payments.push(
      legacy
        ? base
        : { ...base, reference: reference || null, method: payment.pm || null },
    );
  }

  // One pivot row per (contact, currency): mixing currencies in a single row
  // produced a meaningless difference.
  for (const contact of Array.isArray(state?.contacts) ? state.contacts : []) {
    const byCurrency = pivots.get(String(contact.id));
    if (!byCurrency) continue;
    for (const [currency, pivot] of byCurrency) {
      if (!pivot.to && !pivot.by) continue;
      rows.namePivot.push({
        name: null,
        contact_uuid_fk: contactUuids[contact.id] ?? null,
        currency,
        amount_owed_to_me: pivot.to.toFixed(2),
        amount_owed_by_me: pivot.by.toFixed(2),
        amount_difference: (pivot.to - pivot.by).toFixed(2),
      });
    }
  }

  return { version: legacy ? 8 : 9, ledgerCurrency, rows };
};
