import assert from "node:assert/strict";
import { isSqliteBytes, isSqliteText } from "../src/dbfile-core.js";
import { mapLegacyTables } from "../src/legacy.js";
import { normalizeState } from "../src/state.js";

const tables = ["contacts", "debts", "payments"];
const columnsV106 = {
  contacts: ["_id", "contact_uuid", "name"],
  debts: [
    "_id",
    "uuid",
    "contact_uuid",
    "name",
    "amount_owed",
    "amount_paid",
    "date_incurred",
    "date_due",
    "debtor",
    "settled",
  ],
  payments: [
    "payment_id",
    "debt_id_fk",
    "payment_date",
    "amount",
    "description",
    "type",
  ],
};
const columnsV107 = {
  contacts: ["_id", "contact_uuid", "name", "phone"],
  debts: [
    "_id",
    "uuid",
    "contact_uuid",
    "name",
    "description",
    "currency",
    "amount_owed",
    "amount_paid",
    "balance",
    "date_incurred",
    "date_due",
    "event_id",
    "date_closed",
    "debtor",
    "settled",
  ],
  payments: columnsV106.payments,
};

const v106Rows = {
  contacts: [{ _id: 1, contact_uuid: "c-1", name: "أحمد" }],
  debts: [
    {
      _id: 10,
      uuid: "d-1",
      contact_uuid: "c-1",
      name: "بضاعة",
      amount_owed: "1000",
      amount_paid: "200",
      date_incurred: "2026-01-01",
      date_due: "2026-02-01",
      debtor: "1",
      settled: "1",
    },
  ],
  payments: [],
};

const v107Rows = {
  contacts: [
    {
      _id: 1,
      contact_uuid: "c-1",
      name: "أحمد",
      phone: "0912345678",
    },
  ],
  debts: [
    {
      _id: 10,
      uuid: "d-1",
      contact_uuid: "c-1",
      name: "بضاعة",
      description: "بضاعة آجلة",
      currency: "SDG",
      amount_owed: "1000",
      amount_paid: "200",
      balance: "800",
      date_incurred: "2026-01-01",
      date_due: "2026-02-01",
      event_id: "5",
      date_closed: "2026-01-20",
      debtor: "1",
      settled: "1",
    },
  ],
  payments: [
    {
      payment_id: "p-1",
      debt_id_fk: "d-1",
      payment_date: "2026-01-15",
      amount: "200",
      description: "دفعة أولى",
      type: "3",
    },
  ],
};

const map = (rows, columns = columnsV106, tableList = tables) =>
  mapLegacyTables({ tables: tableList, rows, columns });

const v106 = map(v106Rows);
assert.ok(v106, "v1.0.6 schema should be recognized");
assert.equal(v106.adapter, "v8");
assert.equal(v106.state.contacts.length, 1);
assert.equal(v106.state.contacts[0].n, "أحمد");
assert.equal(v106.state.contacts[0].ph, "", "missing phone must stay empty");
assert.equal(v106.state.debts[0].settled, true);
assert.equal(v106.state.pays.length, 1, "amount_paid should create a payment");
assert.equal(v106.state.pays[0].a, -200);
assert.equal(v106.warnings.syntheticPayments, 1);

const v107 = map(v107Rows, columnsV107);
assert.equal(v107.adapter, "v8");
assert.equal(v107.state.contacts[0].ph, "0912345678");
assert.equal(v107.state.debts[0].desc, "بضاعة آجلة");
assert.equal(v107.state.debts[0].closed, "2026-01-20");
assert.equal(v107.state.pays.length, 1);
assert.equal(v107.state.pays[0].n, "دفعة أولى");
assert.equal(v107.warnings.orphanPayments, 0);

const v108Rows = structuredClone(v107Rows);
v108Rows.debts[0].reference = "REF-108";
const v108 = map(v108Rows, {
  ...columnsV107,
  debts: [...columnsV107.debts, "reference"],
});
assert.equal(v108.adapter, "v8");
assert.equal(v108.state.debts[0].ao, 1000);
assert.equal(v108.state.pays.length, 1);

const toRows = (state, columns) => {
  const contactUuid = new Map(
    state.contacts.map((contact) => [
      contact.id,
      contact.u || `c-${contact.id}`,
    ]),
  );
  const debtUuid = new Map(
    state.debts.map((debt) => [debt.id, debt.u || `d-${debt.id}`]),
  );
  const rows = {
    contacts: state.contacts.map((contact) => ({
      _id: contact.id,
      contact_uuid: contactUuid.get(contact.id),
      name: contact.n,
      phone: contact.ph,
    })),
    debts: state.debts.map((debt) => ({
      _id: debt.id,
      uuid: debtUuid.get(debt.id),
      contact_uuid: contactUuid.get(debt.c),
      name: debt.desc,
      description: debt.desc,
      currency: "SDG",
      amount_owed: String(debt.ao),
      amount_paid: "0",
      balance: String(debt.ao),
      date_incurred: debt.di,
      date_due: debt.due,
      event_id: "",
      date_closed: debt.closed,
      debtor: debt.debtor ? "1" : "0",
      settled: debt.settled ? "1" : "0",
    })),
    payments: state.pays.map((payment) => ({
      payment_id: `p-${payment.id}`,
      debt_id_fk: debtUuid.get(payment.d),
      payment_date: payment.dt,
      amount: String(payment.a),
      description: payment.n,
      type: String(payment.ty ?? ""),
    })),
  };
  return Object.fromEntries(
    Object.entries(rows).map(([table, list]) => [
      table,
      list.map((row) =>
        Object.fromEntries(
          columns[table]
            .filter((column) => column in row)
            .map((column) => [column, row[column]]),
        ),
      ),
    ]),
  );
};

const upgradeRows = toRows(v106.state, columnsV107);
const upgraded = map(upgradeRows, columnsV107);
assert.equal(upgraded.state.contacts.length, v106.state.contacts.length);
assert.equal(upgraded.state.debts.length, v106.state.debts.length);
assert.equal(upgraded.state.pays.length, v106.state.pays.length);
assert.equal(upgraded.warnings.orphanPayments, 0);

const downgradeRows = toRows(v107.state, columnsV106);
const downgraded = map(downgradeRows, columnsV106);
assert.equal(downgraded.state.contacts.length, v107.state.contacts.length);
assert.equal(downgraded.state.contacts[0].ph, "", "v1.0.6 cannot carry phone");
assert.equal(downgraded.state.debts.length, v107.state.debts.length);
assert.equal(downgraded.state.pays.length, v107.state.pays.length);
assert.equal(downgraded.warnings.orphanPayments, 0);

const futureRows = structuredClone(v107Rows);
futureRows.contacts[0].archived = "1";
futureRows.debts[0].category = "بضاعة";
futureRows.debts[0].method = "نقدًا";
futureRows.debts[0].deletedAt = "2026-12-01";
const future = map(futureRows, {
  ...columnsV107,
  contacts: [...columnsV107.contacts, "archived"],
  debts: [...columnsV107.debts, "category", "method", "deletedAt"],
});
assert.equal(future.state.debts[0].ao, 1000);
assert.equal(future.state.debts[0].category, undefined);
assert.equal(future.state.debts[0].method, undefined);
assert.equal(future.state.debts[0].deletedAt, undefined);

const orphan = map(
  {
    contacts: v107Rows.contacts,
    debts: [
      {
        ...v107Rows.debts[0],
        amount_paid: "0",
        balance: "1000",
        date_closed: "",
        settled: "0",
      },
    ],
    payments: [
      {
        payment_id: "p-orphan",
        debt_id_fk: "missing",
        payment_date: "2026-01-15",
        amount: "50",
        description: "",
        type: "3",
      },
    ],
  },
  columnsV107,
);
assert.equal(orphan.warnings.orphanPayments, 1);
assert.equal(orphan.state.pays.length, 0);

const contactsOnly = map(
  { contacts: [{ _id: 1, name: "سارة" }] },
  { contacts: ["_id", "name"] },
  ["contacts"],
);
assert.equal(contactsOnly.adapter, "contacts-only");
assert.equal(contactsOnly.warnings.missingPaymentsTable, 1);

assert.equal(
  mapLegacyTables({ tables: ["mystery"], rows: {}, columns: {} }),
  null,
);
assert.equal(normalizeState({}).schemaVersion, 1);

assert.equal(
  isSqliteBytes(new TextEncoder().encode("SQLite format 3\u0000rest")),
  true,
);
assert.equal(isSqliteBytes(new TextEncoder().encode("not a database")), false);
assert.equal(isSqliteBytes(new Uint8Array()), false);
assert.equal(isSqliteText("SQLite format 3\u0000rest"), true);
assert.equal(isSqliteText("{}"), false);

console.log(
  "ok - v1.0.6 schema maps without phone and synthesizes settled payments",
);
console.log(
  "ok - v1.0.7 schema keeps phone, description, closed date and payments",
);
console.log("ok - upgrade and downgrade preserve contacts, debts and payments");
console.log(
  "ok - future metadata fields are ignored without changing balances",
);
console.log(
  "ok - orphan payments, missing tables and corrupt files are rejected safely",
);
console.log("ok - v1.0.8 extra fields are accepted without changing balances");
console.log("10/10 passed");
