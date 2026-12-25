import assert from "node:assert/strict";
import {
  CONNECTION_TIMEOUT_MESSAGE,
  DEFAULT_TIMEOUT_MS,
  fetchWithTimeout,
} from "../src/net.js";
import EN from "../src/i18n/en/index.js";

const realFetch = globalThis.fetch;
const calls = [];

const slowFetch = async (input, options = {}) => {
  calls.push({ input, options });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 40);
    options.signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      const error = new Error("aborted");
      error.name = "AbortError";
      reject(error);
    });
  });
  return { ok: true };
};

globalThis.fetch = slowFetch;

await assert.rejects(
  () => fetchWithTimeout("https://example.test/slow", {}, 5),
  { message: CONNECTION_TIMEOUT_MESSAGE },
);

const response = await fetchWithTimeout("https://example.test/fast", {}, 500);
assert.equal(response.ok, true);

const controller = new AbortController();
await fetchWithTimeout(
  "https://example.test/signal",
  { signal: controller.signal },
  5,
);
assert.equal(calls.at(-1).options.signal, controller.signal);

await fetchWithTimeout("https://example.test/plain", {}, 0);
assert.equal(calls.at(-1).options.signal, undefined);

globalThis.fetch = async () => {
  throw new Error("boom");
};
await assert.rejects(
  () => fetchWithTimeout("https://example.test/boom", {}, 500),
  /boom/,
);

globalThis.fetch = realFetch;

assert.ok(DEFAULT_TIMEOUT_MS > 0);
assert.equal(typeof EN[CONNECTION_TIMEOUT_MESSAGE], "string");

console.log("net checks passed");
