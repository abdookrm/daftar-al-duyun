import assert from "node:assert/strict";
import { createSyncGuard } from "../src/sync-guard.js";

const start = 1000;
const guard = createSyncGuard({ maxFailures: 3, windowMs: 5000 });
assert.equal(guard.verify(false, start), "rejected");
assert.equal(guard.verify(false, start + 1), "rejected");
assert.equal(guard.verify(false, start + 2), "rejected");
assert.equal(guard.verify(true, start + 3), "limited");
assert.equal(guard.verify(false, start + 4999), "limited");
assert.equal(guard.verify(true, start + 5000), "ok");

assert.equal(guard.verify(false, start + 5001), "rejected");
assert.equal(guard.verify(false, start + 5002), "rejected");
assert.equal(guard.verify(true, start + 5003), "ok");
assert.equal(guard.verify(false, start + 5004), "rejected");

guard.reset();
assert.equal(guard.verify(true, start + 5005), "ok");

console.log("ok - LAN sync pairing-code guard rate limits failures");
