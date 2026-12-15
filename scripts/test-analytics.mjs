import assert from "node:assert/strict";
import {
  buildAnalytics,
  buildConcentration,
  buildContactBehavior,
  buildCoverage,
  buildHeatmap,
  rangeForPeriod,
} from "../src/analytics-core.js";
import {
  addDaysKey,
  previousRangeFor,
  startOfWeekKey,
} from "../src/analytics/dates.js";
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
assert.equal(startOfWeekKey("2026-12-07"), "2026-12-05");
assert.deepEqual(
  previousRangeFor("month", { start: "2026-12-01", end: "2026-12-07" }),
  { start: "2026-11-01", end: "2026-11-07" },
);
assert.deepEqual(
  previousRangeFor("month", { start: "2026-12-01", end: "2026-12-31" }),
  { start: "2026-11-01", end: "2026-11-30" },
);
assert.deepEqual(
  previousRangeFor("year", { start: "2026-01-01", end: "2026-03-15" }),
  { start: "2025-01-01", end: "2025-03-15" },
);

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
assert.deepEqual(report.to.waterfall, {
  opening: 100,
  additions: 240,
  payments: 0,
  writeOffs: 0,
  deductions: 0,
  closing: 340,
  netChange: 240,
  expected: 340,
  reconciles: true,
  steps: [
    { id: "opening", amount: 100, start: 0, end: 100 },
    { id: "additions", amount: 240, start: 100, end: 340 },
    { id: "deductions", amount: 0, start: 340, end: 340 },
    { id: "closing", amount: 340, start: 0, end: 340 },
  ],
});
assert.equal(report.to.concentration.topShare, 100);
assert.equal(report.to.concentration.risk, "high");
assert.equal(report.to.concentration.top.name, "أحمد");
assert.equal(report.to.compare.rates.avgPerCalendarDay.previous, 14.29);
assert.equal(report.to.compare.rates.avgPerCalendarDay.current, 34.29);
assert.equal(report.to.compare.rates.avgPerCalendarDay.pct, 140);
assert.equal(report.by.compare.rates.avgPerCalendarDay.previous, 0);
assert.equal(report.by.compare.rates.avgPerCalendarDay.pct, null);
assert.equal(report.to.compare.rates.collectionRate.previous, 0);
assert.equal(report.by.compare.rates.collectionRate.previous, 0);
assert.equal(report.by.compare.rates.collectionRate.delta, 23.1);

const previousPaid = buildAnalytics(
  {
    ...state,
    pays: [
      ...state.pays,
      { id: 24, d: 10, a: -40, dt: "2026-11-03" },
    ],
  },
  { period: "month", anchor: "2026-12-07", today: "2026-12-07", lang: "ar" },
);
assert.equal(previousPaid.to.compare.rates.collectionRate.previous, 40);
assert.equal(previousPaid.to.compare.rates.collectionRate.delta, -40);
assert.equal(previousPaid.to.compare.rates.collectionRate.pct, -100);

const insightStage = buildAnalytics(state, {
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
    heatmap: true,
  },
});
assert.equal(insightStage.to.heatmap.days.length, 84);
assert.equal(insightStage.to.heatmap.totalCount, 4);
assert.equal(insightStage.to.heatmap.totalAmount, 340);
assert.equal(insightStage.to.heatmap.activeDays, 4);
assert.equal(insightStage.heatmapAll.days.length, 84);
assert.equal(insightStage.heatmapAll.totalCount, 8);
assert.equal(insightStage.heatmapAll.totalAmount, 500);
assert.equal(
  insightStage.to.heatmap.days.find((day) => day.date === "2026-12-01").count,
  1,
);
assert.ok(
  insightStage.to.heatmap.days.find((day) => day.date === "2026-12-01").level > 0,
);
assert.equal(
  insightStage.to.heatmap.days.find((day) => day.date === "2026-12-07").count,
  0,
);

const heatmap = buildHeatmap(state, "to", "2026-12-07", 84);
assert.equal(heatmap.days.length, 84);
assert.equal(heatmap.days[0].date, addDaysKey("2026-12-07", -83));
assert.equal(heatmap.days[83].date, "2026-12-07");
assert.equal(
  heatmap.days.find((day) => day.date === "2026-12-05").count,
  1,
);

const concentration = buildConcentration([
  { id: 1, name: "A", balance: 60 },
  { id: 2, name: "B", balance: 25 },
  { id: 3, name: "C", balance: 10 },
  { id: 4, name: "D", balance: 5 },
]);
assert.equal(concentration.total, 100);
assert.equal(concentration.top.name, "A");
assert.equal(concentration.top.share, 60);
assert.equal(concentration.next.count, 2);
assert.equal(concentration.next.share, 35);
assert.equal(concentration.rest.count, 1);
assert.equal(concentration.rest.share, 5);
assert.equal(concentration.risk, "high");
assert.equal(
  buildConcentration([
    { name: "A", balance: 50 },
    { name: "B", balance: 50 },
  ]).risk,
  "medium",
);
assert.equal(
  buildConcentration([
    { name: "A", balance: 24 },
    { name: "B", balance: 19 },
    { name: "C", balance: 19 },
    { name: "D", balance: 19 },
    { name: "E", balance: 19 },
  ]).risk,
  "low",
);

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
  writtenOff.to.waterfall.additions,
  writtenOff.to.movement.balanceAdditions,
);
assert.equal(
  writtenOff.to.waterfall.deductions,
  writtenOff.to.movement.reductions + writtenOff.to.movement.writtenOffDebts,
);
assert.equal(writtenOff.to.waterfall.reconciles, true);
assert.equal(
  writtenOff.to.waterfall.opening +
    writtenOff.to.waterfall.additions -
    writtenOff.to.waterfall.deductions,
  writtenOff.to.waterfall.closing,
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
assert.equal(writtenOff.to.closure.writtenOff, 2);
assert.equal(writtenOff.to.closure.closed, 2);
assert.equal(writtenOff.to.closure.open, 2);
assert.ok(
  writtenOff.to.aging.rows.every((row) =>
    row.items.every((item, index, list) =>
      index ? list[index - 1].amount >= item.amount : true,
    ),
  ),
);

assert.equal(report.to.closure.total, 2);
assert.equal(report.to.closure.closed, 0);
assert.equal(report.to.closure.open, 2);
assert.equal(report.by.closure.total, 2);
assert.equal(report.to.brief.change, 240);
assert.equal(report.to.brief.collectionDays, null);
assert.equal(report.to.brief.stagnantCount, 0);
assert.equal(report.by.brief.paid, 30);
assert.equal(report.by.brief.newObligations, 80);
assert.equal(report.by.brief.top3Share, 100);
assert.equal(report.by.brief.excessCount, 0);

const coverage = buildCoverage(report.combined, 150);
assert.equal(coverage.coverage, 150);
assert.equal(coverage.covered, true);
assert.equal(coverage.comprehensive, 390);
assert.equal(buildCoverage(report.combined, 0).coverage, null);

const behavior = buildContactBehavior(state, 1);
assert.equal(behavior.peakBalance, 340);
assert.equal(behavior.averagePaymentInterval, 3);
assert.equal(behavior.operations, 4);
assert.equal(behavior.debtCount, 2);
assert.equal(behavior.paymentCount, 2);

console.log(
  "ok - analytics periods, balances, movement, rates, aging, buckets, waterfall, concentration, heatmap, closure, brief, coverage, contact behavior",
);
