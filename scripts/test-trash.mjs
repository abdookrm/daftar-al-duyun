import assert from "node:assert/strict";
import { normalizeState } from "../src/state.js";
import {
  addTrashEntry,
  appendAudit,
  normalizeAudit,
  normalizeTrash,
  restoreTrashEntry,
} from "../src/trash-core.js";

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const state = () =>
  normalizeState({
    contacts: [{ id: 1, n: "أحمد" }],
    debts: [{ id: 2, c: 1, debtor: 1, ao: 100, di: "2026-12-01" }],
    pays: [{ id: 3, d: 2, a: -20, dt: "2026-12-02" }],
    nid: 4,
  });

test("trash entries survive normalization and keep next ids safe", () => {
  const original = state();
  addTrashEntry(original, {
    id: "t1",
    kind: "debt",
    label: "دين",
    data: { debt: original.debts[0], pays: original.pays },
  });
  original.debts = [];
  original.pays = [];
  original.nid = 4;
  const normalized = normalizeState(original);
  assert.equal(normalized.trash.length, 1);
  assert.ok(normalized.nid > 3);
});

test("restoring a contact restores debts and payments", () => {
  const original = state();
  const contact = original.contacts[0];
  const debts = [...original.debts];
  const pays = [...original.pays];
  const next = state();
  next.contacts = [];
  next.debts = [];
  next.pays = [];
  next.nid = 4;
  addTrashEntry(next, {
    id: "t1",
    kind: "contact",
    label: "أحمد",
    data: { contact, debts, pays },
  });
  const result = restoreTrashEntry(next, "t1");
  assert.equal(result.restored, 3);
  assert.equal(next.contacts.length, 1);
  assert.equal(next.debts.length, 1);
  assert.equal(next.pays.length, 1);
  assert.equal(next.trash.length, 0);
});

test("restoring after an id collision assigns new ids", () => {
  const next = state();
  const oldDebt = { ...next.debts[0] };
  const oldPayment = { ...next.pays[0] };
  addTrashEntry(next, {
    id: "t1",
    kind: "debt",
    label: "دين",
    data: { debt: oldDebt, pays: [oldPayment] },
  });
  next.debts.push({ ...oldDebt, desc: "نسخة جديدة" });
  next.pays.push({ ...oldPayment, n: "نسخة جديدة" });
  const result = restoreTrashEntry(next, "t1");
  assert.equal(result.restored, 2);
  assert.equal(new Set(next.debts.map((item) => item.id)).size, 2);
  assert.equal(new Set(next.pays.map((item) => item.id)).size, 2);
});

test("restored ids never collide across tables", () => {
  const next = state();
  const contact = { id: 3, n: "زبون قديم" };
  addTrashEntry(next, {
    id: "t1",
    kind: "contact",
    label: "زبون قديم",
    data: { contact, debts: [], pays: [] },
  });
  restoreTrashEntry(next, "t1");
  const ids = [
    ...next.contacts.map((item) => item.id),
    ...next.debts.map((item) => item.id),
    ...next.pays.map((item) => item.id),
  ];
  assert.equal(new Set(ids).size, ids.length);
});

test("restoring a payment requires its debt", () => {
  const next = state();
  const payment = next.pays[0];
  next.pays = [];
  addTrashEntry(next, {
    id: "t1",
    kind: "payment",
    label: "دفعة",
    data: { payment },
  });
  next.debts = [];
  const result = restoreTrashEntry(next, "t1");
  assert.equal(result.restored, 0);
  assert.equal(next.trash.length, 1);
});

test("audit is capped and normalized", () => {
  const entries = Array.from({ length: 510 }, (_, index) => ({
    id: `a${index}`,
    at: "2026-12-01T10:00:00.000Z",
    actor: "المستخدم",
    action: "update",
    details: `حدث ${index}`,
  }));
  const normalized = normalizeAudit(entries);
  assert.equal(normalized.length, 500);
  assert.equal(normalized[0].details, "حدث 10");
  const target = state();
  appendAudit(target, { actor: "أحمد", action: "delete", details: "حذف دين" });
  assert.equal(target.audit.length, 1);
  assert.equal(target.audit[0].actor, "أحمد");
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
if (failed) process.exit(1);
