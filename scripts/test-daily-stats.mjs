import assert from "node:assert/strict";
import { nextDailyStatsAt, runDailyStats } from "../src/daily-stats.js";

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
};

const morning = new Date("2026-12-07T08:00:00").getTime();
const next = nextDailyStatsAt(morning);
const nextDate = new Date(next);
assert.equal(nextDate.getDate(), 8);
assert.equal(nextDate.getHours(), 0);
assert.equal(nextDate.getMinutes(), 0);

const late = new Date("2026-12-07T23:59:45").getTime();
assert.equal(new Date(nextDailyStatsAt(late)).getDate(), 8);
const afterMidnight = new Date("2026-12-08T00:00:10").getTime();
assert.equal(new Date(nextDailyStatsAt(afterMidnight)).getDate(), 9);

const state = {
  ts: 1,
  nid: 2,
  contacts: [],
  debts: [],
  pays: [],
  settings: {},
};
const result = await runDailyStats(state, {
  signature: "1:2:0:0:0:0",
  lang: "ar",
  today: "2026-12-07",
});
for (const period of ["day", "week", "month", "year"])
  assert.ok(result[period], `${period} snapshot must be cached`);
assert.ok(memory.get("daftar-al-duyun:analytics-cache:v2"));

console.log("ok - daily stats schedule and end-of-day precomputation");
