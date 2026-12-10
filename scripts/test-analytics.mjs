import assert from "node:assert/strict";
import { buildAnalytics, rangeForPeriod } from "../src/analytics-core.js";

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
assert.equal(report.to.buckets.find((bucket) => bucket.id === "100to500").count, 2);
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

console.log("ok - analytics periods, balances, movement, rates, aging, buckets");
