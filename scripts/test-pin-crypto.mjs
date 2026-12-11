import assert from "node:assert/strict";
import {
  MAX_FAILED_ATTEMPTS,
  hashPin,
  lockoutRemaining,
  nextFailureState,
  pinHashNeedsUpgrade,
  verifyPinHash,
} from "../src/pin-crypto.js";

const salt = "test-salt";
const hash = await hashPin("1234", salt, 10000);
assert.match(hash, /^[0-9a-f]{64}$/);
assert.equal(await verifyPinHash("1234", { salt, hash, iterations: 10000 }), true);
assert.equal(await verifyPinHash("4321", { salt, hash, iterations: 10000 }), false);
assert.equal(await verifyPinHash("1234", { salt, hash: "00" }), false);
assert.equal(pinHashNeedsUpgrade({ v: 2, iterations: 30000 }), false);
assert.equal(pinHashNeedsUpgrade({ v: 2, iterations: 10000 }), true);
assert.equal(pinHashNeedsUpgrade({ v: 2, iterations: 120000 }), false);
assert.equal(pinHashNeedsUpgrade({ v: 2, iterations: 1000000 }), false);
assert.equal(pinHashNeedsUpgrade({ v: 1 }), true);

let config = { failedAttempts: 0, lockedUntil: 0 };
for (let attempt = 1; attempt <= MAX_FAILED_ATTEMPTS; attempt += 1)
  config = { ...config, ...nextFailureState(config, 1000) };
assert.equal(config.failedAttempts, MAX_FAILED_ATTEMPTS);
assert.ok(lockoutRemaining(config, 1000) > 0);
assert.equal(lockoutRemaining(config, config.lockedUntil), 0);

const later = { ...config, ...nextFailureState(config, 2000) };
assert.ok(later.lockedUntil > config.lockedUntil, "lockout must grow");

console.log("ok - PBKDF2 PIN hashing and progressive lockout policy");
