import assert from "node:assert/strict";
import {
  applyPairingSettingsPackage,
  buildPairingSettingsPackage,
  PAIRING_FORMAT,
} from "../src/pairing-core.js";

const source = {
  lang: "ar",
  cloud: {
    whatsapp: "+249900000000",
    telegram: "my_bot",
    telegramToken: "123:secret",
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

const withToken = buildPairingSettingsPackage(source, {
  includeToken: true,
  generatedAt: "2026-12-07T00:00:00.000Z",
  deviceName: "phone",
});
assert.equal(withToken.format, PAIRING_FORMAT);
assert.equal(withToken.version, 1);
assert.equal(withToken.telegram.telegramToken, "123:secret");
assert.equal(withToken.telegram.telegramChatId, "77");
assert.equal(withToken.telegram.telegramStats.version, 1);

const withoutToken = buildPairingSettingsPackage(source, {
  includeToken: false,
});
assert.equal(withoutToken.telegram.telegramToken, undefined);
assert.equal(withoutToken.telegram.telegramChatId, "77");

const target = { lang: "en", cloud: { telegramToken: "old:token" } };
const merged = applyPairingSettingsPackage(target, withToken);
assert.equal(merged.lang, "en");
assert.equal(merged.cloud.telegramToken, "123:secret");
assert.equal(merged.cloud.telegramChatId, "77");
assert.equal(merged.cloud.telegramStats.version, 1);
assert.equal(target.cloud.telegramToken, "old:token");

const noToken = applyPairingSettingsPackage({}, withoutToken);
assert.equal(noToken.cloud.telegramToken, undefined);
assert.equal(noToken.cloud.telegramChatId, "77");

assert.throws(
  () => applyPairingSettingsPackage({}, { format: "other", version: 1 }),
  /اقتران/,
);

console.log("ok - pairing package includes Telegram settings and token policy");
