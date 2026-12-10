import assert from "node:assert/strict";
import {
  TELEGRAM_AUTO_SYNC_INTERVAL_MS,
  autoSyncRemainingMs,
  canAutoSync,
} from "../src/cloud-config.js";

const now = Date.parse("2026-12-07T12:00:00.000Z");
assert.equal(canAutoSync("", now), true);
assert.equal(canAutoSync(null, now), true);
assert.equal(canAutoSync(new Date(now - 1000).toISOString(), now), false);
assert.equal(
  canAutoSync(new Date(now - TELEGRAM_AUTO_SYNC_INTERVAL_MS).toISOString(), now),
  true,
);
assert.equal(
  autoSyncRemainingMs(new Date(now - 1000).toISOString(), now),
  TELEGRAM_AUTO_SYNC_INTERVAL_MS - 1000,
);
assert.equal(autoSyncRemainingMs("", now), 0);

console.log("ok - daily auto-sync guard");
