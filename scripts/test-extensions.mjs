import assert from "node:assert/strict";
import {
  DEFAULT_CATALOG,
  normalizeCatalog,
  parseBinanceP2P,
  parseCoinPaprikaPrices,
  parseCryptoPrices,
  parseCurrencyRates,
  parseStockQuote,
  setInstalled,
  installedIds,
} from "../src/extensions-core.js";
import {
  parseTelegramChat,
  parseTelegramMe,
  redactBackupState,
  telegramErrorText,
} from "../src/cloud-core.js";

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

const paprika = parseCoinPaprikaPrices(
  [
    {
      symbol: "ETH",
      name: "Ethereum",
      quotes: { USD: { price: 3000, percent_change_24h: 1.2 } },
    },
    {
      symbol: "SOL",
      name: "Solana",
      quotes: { USD: { price: 150, percent_change_24h: -2 } },
    },
  ],
  { config: { symbols: ["ETH", "SOL"], labels: { ETH: "ETH" } } },
);
assert.equal(paprika.length, 2);
assert.equal(paprika[0].name, "Ethereum");
assert.equal(paprika[1].label, "SOL");

const p2p = parseBinanceP2P(
  {
    data: [
      { adv: { price: "12000" } },
      { adv: { price: "12333.5" } },
      { adv: { price: "11950" } },
    ],
  },
  { config: { asset: "USDT", fiat: "SDG" } },
);
assert.equal(p2p.length, 3);
assert.equal(p2p[0].label, "USDT/SDG");
assert.equal(p2p[0].value, 11950);
assert.equal(p2p[2].value, 12333.5);
assert.ok(p2p[1].value > p2p[0].value && p2p[1].value < p2p[2].value);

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
assert.equal(catalog.length, DEFAULT_CATALOG.length);
assert.ok(catalog.every((item) => item.id && item.type && item.category));
assert.equal(new Set(catalog.map((item) => item.id)).size, catalog.length);
assert.ok(catalog.some((item) => item.category === "commodities"));
assert.ok(catalog.some((item) => item.category === "indices"));
assert.ok(catalog.some((item) => item.config?.source === "binance-p2p"));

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
const latestChat = parseTelegramChat(
  {
    ok: true,
    result: [
      {
        message: {
          chat: { id: 7, type: "group", title: "Group" },
          from: { first_name: "Group" },
        },
      },
      {
        message: {
          chat: { id: 9, type: "private" },
          from: { first_name: "Latest" },
        },
      },
    ],
  },
  "",
);
assert.equal(latestChat.chatId, "9");
assert.throws(
  () =>
    parseTelegramChat(
      {
        ok: true,
        result: [
          {
            message: {
              chat: { id: 7, type: "group", title: "Group" },
              from: { first_name: "Group" },
            },
          },
        ],
      },
      "",
    ),
  /لم يتم العثور/,
);
const bot = parseTelegramMe({
  ok: true,
  result: { id: 123, is_bot: true, first_name: "Ledger", username: "ledger_bot" },
});
assert.equal(bot.username, "ledger_bot");
assert.equal(bot.name, "Ledger");
assert.match(telegramErrorText(401, {}), /غير صالح/);
assert.match(telegramErrorText(429, {}), /كثيرة/);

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
console.log("14/14 passed");
