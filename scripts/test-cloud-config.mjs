import assert from "node:assert/strict";
import {
  TELEGRAM_AUTO_SYNC_INTERVAL_MS,
  autoSyncRemainingMs,
  canAutoSync,
  phoneLinks,
  validPhone,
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

const links = phoneLinks("+249 912-345-678");
assert.equal(links.digits, "249912345678");
assert.equal(links.whatsapp, "whatsapp://send?phone=249912345678");
assert.equal(links.whatsappWeb, "https://wa.me/249912345678");
assert.equal(links.telegram, "tg://resolve?phone=249912345678");
assert.equal(links.telegramWeb, "https://t.me/+249912345678");
assert.equal(validPhone("+249912345678"), true);
assert.equal(validPhone("123"), false);

console.log("ok - daily auto-sync guard and phone links");
