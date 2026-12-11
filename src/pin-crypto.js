import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

// A 4-8 digit PIN is low-entropy; progressive lockout is the primary defense.
// 30k keeps unlock responsive on Hermes while still slowing offline guessing.
export const PBKDF2_ITERATIONS = 30000;
export const MAX_PBKDF2_ITERATIONS = 1000000;
export const PBKDF2_KEY_BYTES = 32;
export const MAX_FAILED_ATTEMPTS = 5;
// Android timers are expensive; yield less often while keeping each slice short.
const ASYNC_TICK_MS = 250;
const LOCKOUT_BASE_MS = 30000;
const LOCKOUT_MAX_MS = 15 * 60 * 1000;

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

export const hashPin = async (pin, salt, iterations) => {
  await yieldToUi();
  const hash = await pbkdf2Async(
    sha256,
    utf8ToBytes(String(pin)),
    utf8ToBytes(String(salt)),
    {
      c: Math.min(
        MAX_PBKDF2_ITERATIONS,
        Math.max(10000, Number(iterations) || PBKDF2_ITERATIONS),
      ),
      dkLen: PBKDF2_KEY_BYTES,
      asyncTick: ASYNC_TICK_MS,
    },
  );
  return bytesToHex(hash);
};

export const equalHashes = (left, right) => {
  const a = String(left || "");
  const b = String(right || "");
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1)
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
};

export const pinHashNeedsUpgrade = (config) => {
  const iterations = Number(config?.iterations);
  return (
    Number(config?.v) < 2 ||
    !Number.isFinite(iterations) ||
    iterations < PBKDF2_ITERATIONS
  );
};

export const verifyPinHash = async (pin, config) => {
  if (!config?.salt || !config?.hash) return false;
  const hash = await hashPin(pin, config.salt, config.iterations);
  return equalHashes(hash, config.hash);
};

export const lockoutRemaining = (config, now = Date.now()) =>
  Math.max(0, Number(config?.lockedUntil || 0) - now);

export const nextFailureState = (config, now = Date.now()) => {
  const failedAttempts = Math.max(0, Number(config?.failedAttempts) || 0) + 1;
  const overLimit = Math.max(0, failedAttempts - MAX_FAILED_ATTEMPTS);
  const delay =
    failedAttempts >= MAX_FAILED_ATTEMPTS
      ? Math.min(LOCKOUT_MAX_MS, LOCKOUT_BASE_MS * 2 ** overLimit)
      : 0;
  return { failedAttempts, lockedUntil: delay ? now + delay : 0 };
};
