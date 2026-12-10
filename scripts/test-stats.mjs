import assert from "node:assert/strict";
import {
  buildStatsSnapshot,
  parseStatsSnapshot,
  STATS_FORMAT,
} from "../src/stats-core.js";

const state = {
  schemaVersion: 8,
  settings: { currency: "SDG" },
  contacts: [
    { id: 1, n: "أحمد" },
    { id: 2, n: "سارة" },
  ],
  debts: [
    { id: 10, c: 1, ao: 100, debtor: true, di: "2026-01-01", due: "2000-01-01" },
    { id: 11, c: 2, ao: 50, debtor: false, di: "2026-02-01" },
    { id: 12, c: 1, ao: 0, debtor: true, settled: true, di: "2026-03-01" },
  ],
  pays: [{ id: 20, d: 10, a: -40, at: "2026-03-01T10:00:00.000Z" }],
};

const stats = buildStatsSnapshot(state, {
  generatedAt: "2026-12-07T00:00:00.000Z",
  appVersion: "1.0.13",
});
assert.equal(stats.format, STATS_FORMAT);
assert.equal(stats.version, 1);
assert.equal(stats.schemaVersion, 8);
assert.equal(stats.currency, "SDG");
assert.equal(stats.counts.contacts, 2);
assert.equal(stats.counts.debts, 3);
assert.equal(stats.counts.openDebts, 2);
assert.equal(stats.counts.settledDebts, 1);
assert.equal(stats.counts.writtenOffDebts, 0);
assert.equal(stats.counts.payments, 1);
assert.equal(stats.counts.overdueDebts, 1);
assert.equal(stats.totals.owedToMe, 60);
assert.equal(stats.totals.owedByMe, 50);
assert.equal(stats.totals.net, 10);
assert.equal(stats.totals.principalToMe, 100);
assert.equal(stats.totals.principalByMe, 50);
assert.equal(stats.totals.paymentsIn, 0);
assert.equal(stats.totals.paymentsOut, 40);
assert.equal(stats.totals.cashIn, 50);
assert.equal(stats.totals.cashOut, 140);
assert.equal(stats.totals.volume, 190);
assert.equal(stats.activity.lastPaymentAt, "2026-03-01T10:00:00.000Z");
assert.equal(stats.analytics.period, "month");
assert.equal(stats.analytics.to.balance.closing, 60);
assert.equal(stats.analytics.by.balance.closing, 50);
assert.equal(stats.analytics.to.aging.openAmount, 60);

const parsed = parseStatsSnapshot(JSON.stringify(stats));
assert.deepEqual(parsed, stats);
assert.throws(() => parseStatsSnapshot("{}"), /إحصائيات/);
assert.throws(
  () => parseStatsSnapshot({ format: STATS_FORMAT, version: 2 }),
  /إحصائيات/,
);

const writtenOffState = {
  ...state,
  debts: [
    ...state.debts,
    {
      id: 13,
      c: 2,
      ao: 80,
      debtor: true,
      di: "2026-04-01",
      writeOff: { date: "2026-04-02", reason: "تعذر التحصيل" },
    },
  ],
};
const writtenOffStats = buildStatsSnapshot(writtenOffState, {
  generatedAt: "2026-12-07T00:00:00.000Z",
});
assert.equal(writtenOffStats.counts.writtenOffDebts, 1);
assert.equal(writtenOffStats.counts.openDebts, 2);
assert.equal(writtenOffStats.totals.owedToMe, 60);
assert.equal(writtenOffStats.totals.writtenOffToMe, 80);
assert.equal(writtenOffStats.totals.cashOut, 140);
assert.equal(writtenOffStats.analytics.to.balance.closing, 60);

console.log("ok - statistics snapshot, totals, and validation");
