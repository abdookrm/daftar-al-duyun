import assert from "node:assert/strict";
import {
  applyPairingSettingsPackage,
  PAIRING_FORMAT,
} from "../src/pairing-core.js";

const source = {
  lang: "ar",
  cloud: {
    whatsapp: "+249900000000",
    telegram: "my_bot",
    telegramToken: "123:secret",
    telegramDeviceToken: "device-secret",
    telegramWorkerUrl: "https://worker.test",
    telegramChatId: "77",
    telegramChatTitle: "My chat",
    telegramLastDbFileId: "db-file",
    telegramLastDbFileName: "db.json",
    telegramLastDbUploadedAt: "2026-12-07T00:00:00.000Z",
    telegramLastStatsFileId: "stats-file",
    telegramLastStatsFileName: "stats.json",
    telegramLastStatsUploadedAt: "2026-12-07T00:00:00.000Z",
    telegramStats: { format: "daftar-al-duyun-stats", version: 1 },
  },
};

const pairing = {
  format: PAIRING_FORMAT,
  version: 1,
  generatedAt: "2026-12-07T00:00:00.000Z",
  deviceName: "phone",
  telegram: {
    whatsapp: source.cloud.whatsapp,
    telegramWorkerUrl: source.cloud.telegramWorkerUrl,
    telegramChatId: source.cloud.telegramChatId,
    telegramChatTitle: source.cloud.telegramChatTitle,
    telegramStats: source.cloud.telegramStats,
  },
};

const target = {
  lang: "en",
  cloud: { telegramToken: "old:token", telegramDeviceToken: "old-device" },
};
const merged = applyPairingSettingsPackage(target, pairing);
assert.equal(merged.lang, "en");
assert.equal(merged.cloud.telegramToken, "old:token");
assert.equal(merged.cloud.telegramDeviceToken, "old-device");
assert.equal(
  merged.cloud.telegramWorkerUrl,
  undefined,
  "pairing must not redirect an existing device token to another Worker URL",
);
assert.equal(merged.cloud.telegramChatId, undefined);
assert.equal(merged.cloud.telegramStats, undefined);
assert.equal(target.cloud.telegramToken, "old:token");

const unlinked = applyPairingSettingsPackage({ cloud: {} }, pairing);
assert.equal(
  unlinked.cloud.telegramWorkerUrl,
  "https://worker.test",
  "a device without a token may adopt the host Worker URL",
);

assert.throws(
  () => applyPairingSettingsPackage({}, { format: "other", version: 1 }),
  /اقتران/,
);

console.log(
  "ok - legacy pairing package preserves an existing Telegram session",
);
