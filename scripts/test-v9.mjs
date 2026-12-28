import assert from "node:assert/strict";
import { normalizeState, mapLegacyRows } from "../src/state.js";
import { EXPORT_SCHEMAS } from "../src/dbfile-export.js";

const schema = EXPORT_SCHEMAS[9];
assert.match(schema, /PRAGMA user_version=9/);
for (const column of [
  "category",
  "archived",
  "deleted_at",
  "method",
  "reference",
])
  assert.match(schema, new RegExp(column));
for (const table of ["installments", "attachments", "invoices"])
  assert.match(schema, new RegExp(`CREATE TABLE ${table}`));

const state = normalizeState({
  contacts: [
    {
      id: 1,
      n: "زبون",
      archived: true,
      archivedAt: "2026-01-01",
      deletedAt: "",
    },
  ],
  debts: [{ id: 2, c: 1, ao: 100, cat: "loan" }],
  pays: [{ id: 3, d: 2, a: -10, pm: "bank" }],
});
assert.equal(state.contacts[0].archived, true);
assert.equal(state.contacts[0].archivedAt, "2026-01-01");
assert.equal(state.debts[0].cat, "loan");
assert.equal(state.pays[0].pm, "bank");

const mapped = mapLegacyRows({
  contacts: [{ _id: 1, name: "زبون", archived: "1" }],
  debts: [{ _id: 2, contact_id: 1, amount: 50, category: "service" }],
  payments: [{ debt_id: 2, amount: -5, method: "wallet" }],
});
assert.equal(mapped.state.contacts[0].archived, true);
assert.equal(mapped.state.debts[0].cat, "service");
assert.equal(mapped.state.pays[0].pm, "wallet");

console.log("ok - v9 schema, optional metadata fields, and archive roundtrip");
