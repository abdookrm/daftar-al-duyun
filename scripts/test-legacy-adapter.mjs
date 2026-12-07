import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mapLegacyTables, legacyTableNames } from "../src/legacy.js";

const read = (db) => {
  const tableNames = db
    .prepare("select name from sqlite_master where type='table'")
    .all()
    .map((row) => String(row.name));
  const known = new Set(
    Object.values(legacyTableNames).flat().map((name) => name.toLowerCase()),
  );
  const rows = {};
  const columns = {};
  for (const table of tableNames) {
    const key = table.toLowerCase();
    if (!known.has(key)) continue;
    const quoted = `"${table.replace(/"/g, '""')}"`;
    rows[key] = db.prepare(`select * from ${quoted}`).all();
    columns[key] = db
      .prepare(`PRAGMA table_info(${quoted})`)
      .all()
      .map((column) => String(column.name).toLowerCase());
  }
  return { tables: tableNames, rows, columns };
};

const map = (db) => mapLegacyTables(read(db));
const balance = (state, debtId) =>
  state.debts
    .filter((debt) => debt.id === debtId)
    .reduce(
      (sum, debt) =>
        sum +
        debt.ao +
        state.pays
          .filter((payment) => payment.d === debt.id)
          .reduce((paid, payment) => paid + payment.a, 0),
      0,
    );

const firstRelease = new DatabaseSync(":memory:");
firstRelease.exec(`
  CREATE TABLE debts(_id integer primary key autoincrement, uuid TEXT, contact_uuid TEXT, name TEXT, description TEXT, currency TEXT, amount_owed TEXT, amount_paid TEXT, balance TEXT, date_incurred TEXT, date_due TEXT, event_id INTEGER, date_closed TEXT, debtor TEXT, settled TEXT);
  CREATE TABLE contacts(_id integer primary key autoincrement, contact_uuid TEXT, image_uri TEXT, name TEXT);
  CREATE TABLE payments(payment_id TEXT primary key, debt_id_fk TEXT, payment_date TEXT, amount TEXT, description TEXT, type TEXT);
  INSERT INTO contacts(_id, contact_uuid, name) VALUES(1, 'c1', 'أحمد');
  INSERT INTO debts(_id, uuid, contact_uuid, name, description, currency, amount_owed, amount_paid, date_incurred, debtor, settled) VALUES(1, 'd1', 'c1', NULL, 'بضاعة', 'SDG', '1000', NULL, '1738316276094', '1', '0');
  INSERT INTO payments(payment_id, debt_id_fk, payment_date, amount, description, type) VALUES('p1', 'd1', '1738400000000', '-200', 'دفعة', '3');
`);
const first = map(firstRelease);
assert.equal(first.adapter, "v8");
assert.equal(first.state.contacts.length, 1);
assert.equal(first.state.debts.length, 1);
assert.equal(first.state.pays.length, 1);
assert.equal(balance(first.state, first.state.debts[0].id), 800);
assert.equal(first.state.debts[0].desc, "بضاعة");
assert.ok(first.state.debts[0].di);

const missingTables = new DatabaseSync(":memory:");
missingTables.exec(`
  CREATE TABLE debts(_id integer primary key autoincrement, uuid TEXT, name TEXT, amount_owed TEXT, amount_paid TEXT, date_incurred TEXT, debtor TEXT, settled TEXT);
  INSERT INTO debts(_id, uuid, name, amount_owed, amount_paid, date_incurred, debtor, settled) VALUES(1, 'd1', 'سارة', '500', '500', '1738316276094', '1', '1');
`);
const missing = map(missingTables);
assert.equal(missing.adapter, "v8-aliases");
assert.equal(missing.state.contacts.length, 1);
assert.equal(missing.state.contacts[0].n, "سارة");
assert.equal(missing.warnings.missingContactsTable, 1);
assert.equal(missing.warnings.missingPaymentsTable, 1);
assert.equal(balance(missing.state, missing.state.debts[0].id), 0);

const customersTransactions = new DatabaseSync(":memory:");
customersTransactions.exec(`
  CREATE TABLE customers(_id integer primary key autoincrement, name TEXT, phone TEXT);
  CREATE TABLE transactions(_id integer primary key autoincrement, customer_id INTEGER, amount TEXT, date TEXT, note TEXT);
  INSERT INTO customers(_id, name, phone) VALUES(1, 'أحمد', '0912345678');
  INSERT INTO transactions(customer_id, amount, date, note) VALUES(1, '1000', '1738316276094', 'بضاعة');
  INSERT INTO transactions(customer_id, amount, date, note) VALUES(1, '-200', '1738400000000', 'دفعة');
`);
const converted = map(customersTransactions);
assert.equal(converted.adapter, "customers-transactions");
assert.equal(converted.state.contacts.length, 1);
assert.equal(converted.state.debts.length, 1);
assert.equal(converted.state.pays.length, 2);
assert.equal(balance(converted.state, converted.state.debts[0].id), 800);
assert.equal(converted.warnings.legacyCustomerTransactions, 2);
assert.equal(converted.warnings.syntheticDebts, 1);

const aliased = new DatabaseSync(":memory:");
aliased.exec(`
  CREATE TABLE clients(_id integer primary key autoincrement, full_name TEXT, mobile TEXT);
  CREATE TABLE accounts(_id integer primary key autoincrement, uuid TEXT, client_id INTEGER, note TEXT, amount TEXT, date TEXT, is_debtor TEXT);
  CREATE TABLE ledger(_id integer primary key autoincrement, account_id INTEGER, amount TEXT, date TEXT, memo TEXT);
  INSERT INTO clients(_id, full_name, mobile) VALUES(1, 'سارة', '0999999999');
  INSERT INTO accounts(_id, uuid, client_id, note, amount, date, is_debtor) VALUES(1, 'a1', 1, 'سلفة', '0', '1738316276094', '0');
  INSERT INTO ledger(account_id, amount, date, memo) VALUES(1, '-300', '1738400000000', 'سداد');
`);
const aliasResult = map(aliased);
assert.equal(aliasResult.adapter, "v8-aliases");
assert.equal(aliasResult.state.contacts[0].n, "سارة");
assert.equal(aliasResult.state.debts[0].desc, "سلفة");
assert.equal(balance(aliasResult.state, aliasResult.state.debts[0].id), -300);

const unknown = new DatabaseSync(":memory:");
unknown.exec("CREATE TABLE unrelated(id INTEGER)");
assert.equal(map(unknown), null);

console.log("ok - first release v8 schema imports");
console.log("ok - missing contacts/payments are synthesized");
console.log("ok - customers/transactions schema is converted");
console.log("ok - aliased clients/accounts/ledger schema is converted");
console.log("ok - unknown schema is rejected");
console.log("\n5/5 passed");
