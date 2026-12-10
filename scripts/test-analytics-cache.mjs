import assert from "node:assert/strict";
import {
  analyticsCacheKey,
  analyticsSignature,
  clearAnalyticsCache,
  getCachedAnalytics,
} from "../src/analytics-cache.js";

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
};

clearAnalyticsCache();
let calls = 0;
const compute = () => {
  calls += 1;
  return { total: 42, calls };
};
const options = { period: "month", anchor: "2026-12", lang: "ar", today: "2026-12-07" };
const signature = analyticsSignature("1:2:3:4:5:0");

const first = getCachedAnalytics(signature, options, compute);
assert.equal(calls, 1);
assert.equal(first.total, 42);

const second = getCachedAnalytics(signature, options, compute);
assert.equal(calls, 1, "cache hit must not recompute");
assert.equal(second, first);

const otherPeriod = getCachedAnalytics(
  signature,
  { ...options, period: "year" },
  compute,
);
assert.equal(calls, 2, "different period must recompute");
assert.notEqual(otherPeriod, first);

const baseStage = getCachedAnalytics(
  signature,
  { ...options, scope: "base" },
  compute,
);
assert.equal(calls, 3, "different stage scope must recompute");
assert.notEqual(baseStage, first);
assert.notEqual(
  analyticsCacheKey(signature, options),
  analyticsCacheKey(signature, { ...options, scope: "base" }),
);

const persisted = memory.get("daftar-al-duyun:analytics-cache:v2");
assert.ok(persisted && persisted.includes(analyticsCacheKey(signature, options)));

clearAnalyticsCache();
assert.equal(memory.has("daftar-al-duyun:analytics-cache:v2"), false);

console.log("ok - analytics cache keys, hits, persistence, and clearing");
