import assert from "node:assert/strict";
import { buildAnalytics, rangeForPeriod } from "../src/analytics-core.js";
import { amountBuckets } from "../src/analytics/operations.js";

const state = {
  schemaVersion: 8,
  settings: { currency: "SDG" },
  contacts: [
    { id: 1, n: "أحمد" },
    { id: 2, n: "سارة" },
  ],
  debts: [
    { id: 10, c: 1, debtor: 1, ao: 100, di: "2026-11-01", due: "2026-11-15" },
    { id: 11, c: 2, debtor: 0, ao: 50, di: "2026-11-10", due: "2026-12-30" },
    { id: 12, c: 1, debtor: 1, ao: 100, di: "2026-12-01", due: "2026-12-20" },
    { id: 13, c: 2, debtor: 0, ao: 80, di: "2026-12-03" },
  ],
  pays: [
    { id: 20, d: 10, a: 40, dt: "2026-12-02" },
    { id: 21, d: 11, a: -20, dt: "2026-12-04" },
    { id: 22, d: 12, a: 100, dt: "2026-12-05" },
    { id: 23, d: 13, a: -10, dt: "2026-12-06" },
  ],
};

assert.deepEqual(rangeForPeriod("day", "2026-12-07", "2026-12-07"), {
  start: "2026-12-07",
  end: "2026-12-07",
});
assert.deepEqual(rangeForPeriod("week", "2026-12-07", "2026-12-07"), {
  start: "2026-12-01",
  end: "2026-12-07",
});
assert.deepEqual(rangeForPeriod("month", "2026-12-07", "2026-12-07"), {
  start: "2026-12-01",
  end: "2026-12-07",
});

const report = buildAnalytics(state, {
  period: "month",
  anchor: "2026-12-07",
  today: "2026-12-07",
  topLimit: 7,
  lang: "ar",
});

assert.equal(report.to.balance.opening, 100);
assert.equal(report.to.balance.closing, 340);
assert.equal(report.to.movement.newDebts, 100);
assert.equal(report.to.movement.reductions, 0);
assert.equal(report.to.movement.additions, 240);
assert.equal(report.to.rates.activeDays, 3);
assert.equal(report.to.rates.collectionRate, 0);
assert.equal(report.to.rates.activityRatio, 42.9);
assert.equal(report.to.rates.medianOperation, 100);
assert.equal(report.to.rates.avgOpsPerCustomer, 3);
assert.equal(report.to.aging.overdueAmount, 140);
assert.equal(report.to.aging.openAmount, 340);
assert.equal(report.to.customers.top.length, 1);
assert.equal(report.to.customers.top[0].name, "أحمد");
assert.equal(report.to.customers.top[0].balance, 340);
assert.equal(report.to.transactions.top.length, 3);
assert.equal(report.to.transactions.rest.count, 0);
assert.equal(
  report.to.buckets.reduce((sum, bucket) => sum + bucket.count, 0),
  3,
);
assert.equal(report.to.series.length, 7);
assert.deepEqual(
  report.to.series.map((point) => point.closing),
  [200, 240, 240, 240, 340, 340, 340],
);
assert.deepEqual(
  report.to.series.map((point) => point.additions),
  [100, 40, 0, 0, 100, 0, 0],
);

assert.equal(report.by.balance.opening, 50);
assert.equal(report.by.balance.closing, 100);
assert.equal(report.by.movement.newDebts, 80);
assert.equal(report.by.movement.reductions, 30);
assert.equal(report.by.rates.activeDays, 3);
assert.equal(report.by.rates.collectionRate, 23.1);
assert.equal(report.by.aging.overdueAmount, 0);
assert.equal(report.by.customers.top.length, 1);
assert.equal(report.by.customers.top[0].name, "سارة");
assert.equal(report.by.customers.top[0].balance, 100);

assert.equal(report.combined.to, 340);
assert.equal(report.combined.by, 100);
assert.equal(report.combined.net, 240);
assert.equal(report.combined.movement, 350);
assert.equal(report.dailyWindow.length, 30);
assert.equal(report.dailyWindowBy.length, 30);

const rest = buildAnalytics(state, {
  period: "month",
  anchor: "2026-12-07",
  today: "2026-12-07",
  topLimit: 1,
});
assert.equal(rest.to.customers.top.length, 1);
assert.equal(rest.to.customers.rest.count, 0);

const year = buildAnalytics(state, {
  period: "year",
  anchor: "2026-12-07",
  today: "2026-12-07",
});
assert.equal(year.to.series.length, 12);
assert.equal(year.to.balance.closing, 340);

const baseOnly = buildAnalytics(state, {
  period: "month",
  anchor: "2026-12-07",
  today: "2026-12-07",
  includeWindows: false,
  include: {
    series: true,
    customers: false,
    buckets: false,
    aging: false,
    transactions: false,
  },
});
assert.equal(baseOnly.to.balance.closing, 340);
assert.equal(baseOnly.to.series.length, 7);
assert.equal(baseOnly.to.customers.top.length, 0);
assert.equal(baseOnly.to.buckets.length, 0);
assert.equal(baseOnly.to.aging.rows.length, 0);
assert.equal(baseOnly.to.transactions.top.length, 0);
assert.deepEqual(baseOnly.to.windows, {});

const customerStage = buildAnalytics(state, {
  period: "month",
  anchor: "2026-12-07",
  today: "2026-12-07",
  includeWindows: false,
  include: {
    series: false,
    customers: true,
    buckets: false,
    aging: false,
    transactions: false,
  },
});
assert.equal(customerStage.to.customers.top[0].name, "أحمد");
assert.equal(customerStage.to.series.length, 0);

const bucketStage = buildAnalytics(state, {
  period: "month",
  anchor: "2026-12-07",
  today: "2026-12-07",
  includeWindows: false,
  include: {
    series: false,
    customers: false,
    buckets: true,
    aging: false,
    transactions: false,
  },
});
assert.equal(bucketStage.to.buckets.length, 5);
assert.equal(bucketStage.to.frequency.length, 5);

const sgdBuckets = amountBuckets([
  { amount: 250 },
  { amount: 800 },
  { amount: 1200 },
  { amount: 2500 },
  { amount: 5000 },
  { amount: 12000 },
  { amount: 25000 },
  { amount: 60000 },
  { amount: 90000 },
  { amount: 150000 },
]);
assert.equal(sgdBuckets.length, 5);
assert.equal(
  sgdBuckets.reduce((sum, bucket) => sum + bucket.count, 0),
  10,
);
assert.notEqual(
  sgdBuckets[4].count,
  9,
  "large SDG amounts should spread across dynamic bands",
);

const writtenOffState = {
  ...state,
  debts: [
    ...state.debts,
    {
      id: 99,
      c: 1,
      debtor: 1,
      ao: 700,
      di: "2026-12-04",
      due: "2026-12-30",
      writeOff: { date: "2026-12-06", reason: "تعذر التحصيل" },
    },
    {
      id: 98,
      c: 1,
      debtor: 1,
      ao: 300,
      di: "2026-11-20",
      due: "2026-12-30",
      writeOff: { date: "2026-12-05", reason: "تعذر التحصيل" },
    },
  ],
};
const writtenOff = buildAnalytics(writtenOffState, {
  period: "month",
  anchor: "2026-12-07",
  today: "2026-12-07",
  lang: "ar",
});
assert.equal(writtenOff.to.movement.newDebts, 100);
assert.equal(writtenOff.to.movement.writtenOffCount, 2);
assert.equal(writtenOff.to.movement.writtenOffDebts, 1000);
assert.equal(writtenOff.to.movement.writtenOffReduction, 300);
assert.equal(writtenOff.to.movement.writtenOffNewPrincipal, 700);
assert.equal(
  writtenOff.to.movement.balanceAdditions,
  writtenOff.to.movement.additions + 700,
);
assert.equal(
  writtenOff.to.balance.opening +
    writtenOff.to.movement.balanceAdditions -
    writtenOff.to.movement.reductions -
    writtenOff.to.movement.writtenOffDebts,
  writtenOff.to.balance.closing,
);
assert.equal(
  writtenOff.to.aging.rows.reduce((sum, row) => sum + row.count, 0),
  2,
);

const paidWriteOff = buildAnalytics(
  {
    ...state,
    debts: [
      ...state.debts,
      {
        id: 97,
        c: 1,
        debtor: 1,
        ao: 500,
        di: "2026-12-03",
        writeOff: { date: "2026-12-05", reason: "تعذر التحصيل" },
      },
    ],
    pays: [
      ...state.pays,
      { id: 30, d: 97, a: -100, at: "2026-12-04" },
    ],
  },
  { period: "month", anchor: "2026-12-07", today: "2026-12-07", lang: "ar" },
);
assert.equal(paidWriteOff.to.movement.writtenOffDebts, 400);
assert.equal(paidWriteOff.to.movement.writtenOffNewPrincipal, 500);
assert.equal(
  paidWriteOff.to.balance.opening +
    paidWriteOff.to.movement.balanceAdditions -
    paidWriteOff.to.movement.reductions -
    paidWriteOff.to.movement.writtenOffDebts,
  paidWriteOff.to.balance.closing,
);
assert.ok(
  writtenOff.to.aging.rows.every((row) =>
    row.items.every((item, index, list) =>
      index ? list[index - 1].amount >= item.amount : true,
    ),
  ),
);

console.log("ok - analytics periods, balances, movement, rates, aging, buckets");
