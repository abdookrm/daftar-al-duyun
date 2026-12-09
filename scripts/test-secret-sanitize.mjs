import assert from "node:assert/strict";
import {
  hasTelegramTokenField,
  sanitizeStateForStorage,
} from "../src/secret-sanitize.js";

const state = {
  contacts: [{ id: 1 }],
  settings: {
    lang: "ar",
    cloud: {
      telegramToken: "secret-token",
      telegramDeviceToken: "device-token",
      telegramChatId: "42",
    },
  },
};
const sanitized = sanitizeStateForStorage(state);
assert.equal(sanitized.settings.cloud.telegramToken, undefined);
assert.equal(sanitized.settings.cloud.telegramDeviceToken, undefined);
assert.equal(hasTelegramTokenField(sanitized), false);
assert.equal(sanitized.settings.cloud.telegramChatId, "42");
assert.equal(state.settings.cloud.telegramToken, "secret-token", "input is immutable");
assert.equal(
  state.settings.cloud.telegramDeviceToken,
  "device-token",
  "input is immutable",
);

const empty = { settings: { cloud: { telegramToken: "" } } };
const sanitizedEmpty = sanitizeStateForStorage(empty);
assert.equal(hasTelegramTokenField(sanitizedEmpty), false);
assert.equal(sanitizeStateForStorage(sanitizedEmpty), sanitizedEmpty);

const deviceOnly = { settings: { cloud: { telegramDeviceToken: "device" } } };
const sanitizedDevice = sanitizeStateForStorage(deviceOnly);
assert.equal(sanitizedDevice.settings.cloud.telegramDeviceToken, undefined);
assert.equal(hasTelegramTokenField(sanitizedDevice), false);

console.log("ok - Telegram token is removed from persisted and exported state");
