import assert from "node:assert/strict";
import {
  DEFAULT_CATALOG,
  normalizeCatalog,
  parseCryptoPrices,
  parseCurrencyRates,
  parseStockQuote,
  setInstalled,
  installedIds,
} from "../src/extensions-core.js";
import { parseTelegramChat, redactBackupState } from "../src/cloud-core.js";

const currency = parseCurrencyRates(
  { rates: { SDG: 600.5, EUR: 0.92 } },
  { config: { base: "USD", symbols: ["SDG", "EUR"] } },
);
assert.equal(currency.length, 2);
assert.equal(currency[0].label, "USD → SDG");
assert.equal(currency[0].value, 600.5);

const crypto = parseCryptoPrices(
  {
    bitcoin: { usd: 50000, usd_24h_change: 1.5 },
    ethereum: { usd: 3000, usd_24h_change: -0.5 },
  },
  { config: { ids: ["bitcoin", "ethereum"], labels: { bitcoin: "BTC" }, vs: "usd" } },
);
assert.equal(crypto[0].label, "BTC");
assert.equal(crypto[0].change, 1.5);
assert.equal(crypto[1].label, "ETHEREUM");

const stock = parseStockQuote(
  {
    chart: {
      result: [
        {
          meta: {
            symbol: "AAPL",
            shortName: "Apple Inc.",
            regularMarketPrice: 200,
            regularMarketChangePercent: 2.2,
            currency: "USD",
          },
        },
      ],
    },
  },
  "AAPL",
);
assert.equal(stock.name, "Apple Inc.");
assert.equal(stock.value, 200);

const catalog = normalizeCatalog({
  extensions: [
    ...DEFAULT_CATALOG,
    { id: "bad id", type: "currency" },
    { id: "unknown-type", type: "unknown" },
  ],
});
assert.equal(catalog.length, 3);
assert.ok(catalog.every((item) => item.id && item.type));

const settings = setInstalled({ currency: "SDG" }, "currency-rates", true);
assert.deepEqual(installedIds(settings), ["currency-rates"]);
assert.deepEqual(
  installedIds(setInstalled(settings, "currency-rates", false)),
  [],
);

const chat = parseTelegramChat(
  {
    ok: true,
    result: [
      {
        message: {
          chat: { id: 42, type: "private" },
          from: { username: "Abdookrm", first_name: "Abd" },
        },
      },
    ],
  },
  "@abdookrm",
);
assert.equal(chat.chatId, "42");
assert.throws(
  () => parseTelegramChat({ ok: true, result: [] }, "abdookrm"),
  /لم يتم العثور/,
);

const original = {
  settings: {
    lang: "ar",
    cloud: { whatsapp: "+249...", telegram: "user", telegramToken: "secret" },
  },
  debts: [{ id: 1 }],
};
const redacted = redactBackupState(original);
assert.equal(redacted.settings.cloud.telegramToken, "");
assert.equal(redacted.settings.cloud.whatsapp, "+249...");
assert.equal(redacted.settings.lang, "ar");
assert.equal(original.settings.cloud.telegramToken, "secret");

console.log("ok - extension parsers, catalog validation, install state, Telegram chat discovery, and backup redaction");
console.log("9/9 passed");
