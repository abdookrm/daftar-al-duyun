import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { buildAnalytics } from "../src/analytics/index.js";
import { normalizeState } from "../src/state.js";

const CONTACTS = 4000;
const contacts = [];
const debts = [];
const pays = [];
let nextId = 1;
for (let index = 0; index < CONTACTS; index += 1) {
  contacts.push({ id: nextId++, n: `زبون ${index}`, ph: "" });
}
for (let index = 0; index < CONTACTS; index += 1) {
  const debtId = nextId++;
  debts.push({
    id: debtId,
    c: index + 1,
    debtor: 1,
    desc: "دين تجريبي",
    ao: 1000 + index,
    di: "2026-11-01",
    due: "2026-12-20",
    settled: false,
  });
  pays.push({
    id: nextId++,
    d: debtId,
    a: 100 + index,
    dt: "2026-12-02",
    n: "دفعة",
  });
}
const state = {
  settings: { currency: "SDG" },
  contacts,
  debts,
  pays,
  nid: nextId,
};

const normalizeStart = performance.now();
const normalized = normalizeState(state);
const normalizeMs = performance.now() - normalizeStart;

const analyticsStart = performance.now();
const analytics = buildAnalytics(normalized, {
  period: "month",
  anchor: "2026-12-07",
  today: "2026-12-07",
  include: { heatmap: true },
});
const analyticsMs = performance.now() - analyticsStart;

assert.equal(normalized.contacts.length, CONTACTS);
assert.equal(normalized.debts.length, CONTACTS);
assert.equal(normalized.pays.length, CONTACTS);
assert.ok(analytics.combined.operations > 0);
assert.ok(
  normalizeMs < 500,
  `normalizeState took ${normalizeMs.toFixed(0)}ms for ${CONTACTS} accounts`,
);
assert.ok(
  analyticsMs < 1500,
  `buildAnalytics took ${analyticsMs.toFixed(0)}ms for ${CONTACTS} accounts`,
);

console.log(
  `ok - normalizeState ${normalizeMs.toFixed(0)}ms, buildAnalytics ${analyticsMs.toFixed(0)}ms for ${CONTACTS} accounts`,
);
console.log("1/1 passed");
