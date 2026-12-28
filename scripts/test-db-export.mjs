import assert from "node:assert/strict";
import {
  buildExportRows,
  EXPORT_SCHEMAS,
  COMPAT_LOSSES,
} from "../src/dbfile-export.js";
import { mapLegacyRows } from "../src/state.js";

const REV = "REF-778812";
const NOTE = "دفعة أولى نقداً";
const day = (value) => Date.parse(`${value}T00:00:00Z`);

const state = {
  settings: { currency: "SDG" },
  contacts: [
    { id: 1, n: "أحمد", u: "c-1", ph: "‎0912345678" },
    { id: 2, n: "سارة", u: "c-2" },
  ],
  debts: [
    // debt 1: open, USD, one payment with note + reference
    {
      id: 1,
      c: 1,
      ao: 300,
      debtor: 1,
      u: "d-1",
      desc: "سلفة",
      di: "2026-06-01",
      currency: "USD",
    },
    // debt 2: written off, no payments
    {
      id: 2,
      c: 1,
      ao: 500,
      debtor: 1,
      u: "d-2",
      desc: "دين قديم",
      writeOff: { date: "2026-12-01", reason: "غير قابل للتحصيل" },
    },
    // debt 3: ledger currency, settled by a real payment
    { id: 3, c: 2, ao: 200, debtor: 0, u: "d-3", desc: "قرض من سارة" },
    // debt 4: same customer as debt 1 but in the ledger currency
    { id: 4, c: 1, ao: 150, debtor: 1, u: "d-4", desc: "مصروف" },
  ],
  pays: [
    {
      id: 1,
      d: 1,
      a: 100,
      dt: "2026-11-05",
      at: "2026-11-05T10:00:00.000Z",
      r: REV,
      n: NOTE,
      pm: "cash",
      u: "p-1",
    },
    { id: 2, d: 3, a: 200, dt: "2026-11-09", r: "", n: "", u: "p-2" },
  ],
};

const hash = (rows) => rows.map((row) => JSON.stringify(row)).join("|");
const ids = () => "uuid";
const v9 = buildExportRows(state, { ids });
const v8 = buildExportRows(state, { ids, compat: true });

// ---- point 1: the operation number survives the round trip ----------------
const paymentRow = v9.rows.payments.find((row) => row.reference === REV);
assert.ok(paymentRow, "v9 export keeps the reference in its own column");
assert.equal(paymentRow.description, NOTE, "the note stays in description");
assert.equal(paymentRow.payment_id, "uuid");

const imported = mapLegacyRows({
  contacts: v9.rows.contacts,
  debts: v9.rows.debts,
  payments: v9.rows.payments,
}).state;
const importedPayment = imported.pays.find((p) => p.r === REV);
assert.ok(importedPayment, "import reads the reference back");
assert.equal(importedPayment.n, NOTE, "note and reference both survive");
assert.equal(importedPayment.a, 100);

// ---- point 2: a written-off debt must not invent a payment ----------------
assert.equal(
  imported.pays.length,
  state.pays.length,
  "payment count unchanged",
);
const writtenOffDebt = imported.debts.find((d) => d.u === "d-2");
assert.ok(writtenOffDebt.writeOff, "write-off metadata survives");
assert.equal(
  imported.pays.filter((p) => p.d === writtenOffDebt.id).length,
  0,
  "no synthetic payment for a written-off debt",
);
assert.equal(
  imported.pays.reduce((sum, p) => sum + p.a, 0),
  state.pays.reduce((sum, p) => sum + p.a, 0),
  "payment totals unchanged by the round trip",
);

// ---- point 3: per-debt currency, pivot per (contact, currency) ------------
const usdDebt = v9.rows.debts.find((row) => row.uuid === "d-1");
assert.equal(usdDebt.currency, "USD", "debt keeps its own currency");
const sgdDebt = v9.rows.debts.find((row) => row.uuid === "d-3");
assert.equal(
  sgdDebt.currency,
  "SDG",
  "debt without a currency uses the ledger one",
);
assert.equal(imported.debts.find((d) => d.u === "d-1").currency, "USD");
assert.equal(
  imported.settings.currency,
  "SDG",
  "ledger currency = common debt currency",
);

const ahmedPivots = v9.rows.namePivot.filter(
  (row) => row.contact_uuid_fk === "c-1",
);
assert.equal(ahmedPivots.length, 2, "one pivot row per (contact, currency)");
assert.deepEqual(
  ahmedPivots.map((row) => row.currency).sort(),
  ["SDG", "USD"],
  "USD and SDG are never summed together",
);
assert.equal(
  ahmedPivots.find((row) => row.currency === "USD").amount_owed_to_me,
  "400.00",
);
assert.equal(
  ahmedPivots.find((row) => row.currency === "SDG").amount_owed_to_me,
  "150.00",
  "the SDG debt is not added to the USD total",
);

// ---- point 4: the v8 export uses only v8 columns --------------------------
assert.match(EXPORT_SCHEMAS[8], /PRAGMA user_version=8/);
assert.match(EXPORT_SCHEMAS[9], /PRAGMA user_version=9/);
const v8DebtColumns = new Set(Object.keys(v8.rows.debts[0]));
assert.equal(v8DebtColumns.has("category"), false);
assert.equal(v8DebtColumns.has("write_off_date"), false);
const v8PaymentColumns = new Set(Object.keys(v8.rows.payments[0]));
assert.deepEqual(
  [...v8PaymentColumns].sort(),
  ["amount", "debt_id_fk", "description", "payment_date", "payment_id", "type"],
  "v8 payments only carry v8 columns",
);
assert.deepEqual(
  Object.keys(v8.rows.contacts[0]).sort(),
  ["contact_uuid", "name"],
  "v8 contacts only carry v8 columns",
);
assert.equal(v8.rows.payments[0].description, NOTE, "v8 keeps the note");
const v8RoundTrip = mapLegacyRows({
  contacts: v8.rows.contacts,
  debts: v8.rows.debts,
  payments: v8.rows.payments,
}).state;
assert.equal(
  v8RoundTrip.pays.length,
  state.pays.length + 1,
  "v8 has no write-off columns, so the write-off re-imports as one settlement payment",
);
const v8WrittenOff = v8RoundTrip.debts.find((d) => d.u === "d-2");
assert.equal(v8WrittenOff.writeOff, undefined, "the write-off is lost in v8");
assert.equal(
  v8RoundTrip.pays.filter((p) => p.d === v8WrittenOff.id).length,
  1,
  "documented v8 loss: a written-off debt becomes a settlement payment",
);
assert.equal(v8RoundTrip.debts.find((d) => d.u === "d-1").currency, "USD");
assert.ok(COMPAT_LOSSES.includes("writeOff"));
assert.ok(COMPAT_LOSSES.includes("paymentReference"));

// ids stay stable when the state already carries uuids
assert.equal(
  hash(v9.rows.debts),
  hash(buildExportRows(state, { ids }).rows.debts),
);

console.log(
  "ok - export/import keeps references, write-offs, and per-debt currencies",
);
void day;
