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
  parseTelegramBackup,
  downloadTelegramBackup,
  downloadTelegramStats,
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

const telegramBackup = parseTelegramBackup(
  {
    ok: true,
    result: [
      {
        update_id: 1,
        message: {
          message_id: 10,
          chat: { id: 77 },
          document: { file_id: "old-file", file_name: "old.json" },
        },
      },
      {
        update_id: 2,
        message: {
          message_id: 11,
          chat: { id: 88 },
          document: { file_id: "other-chat", file_name: "other.json" },
        },
      },
      {
        update_id: 3,
        message: {
          message_id: 12,
          chat: { id: 77 },
          document: { file_id: "new-file", file_name: "new.json" },
        },
      },
    ],
  },
  "77",
);
assert.equal(telegramBackup.fileId, "new-file");
assert.equal(telegramBackup.fileName, "new.json");
assert.throws(
  () => parseTelegramBackup({ ok: true, result: [] }, "77"),
  /لم يتم العثور على نسخة/,
);

const backupState = {
  contacts: [{ id: 1, n: "زبون" }],
  debts: [],
  pays: [],
};
const statsState = {
  format: "daftar-al-duyun-stats",
  version: 1,
  currency: "SDG",
  counts: { contacts: 1, debts: 0, payments: 0 },
  totals: { net: 0, owedToMe: 0, owedByMe: 0 },
};
const originalFetch = globalThis.fetch;
const requested = [];
globalThis.fetch = async (url) => {
  requested.push(String(url));
  if (String(url).includes("/getFile?"))
    return {
      ok: true,
      json: async () => ({
        ok: true,
        result: {
          file_path: String(url).includes("stats-file")
            ? "documents/stats.json"
            : "documents/backup.json",
        },
      }),
    };
  if (String(url).includes("/file/bot"))
    return {
      ok: true,
      text: async () =>
        JSON.stringify(String(url).includes("stats") ? statsState : backupState),
    };
  if (String(url).includes("/getUpdates"))
    return {
      ok: true,
      json: async () => ({
        ok: true,
        result: [
          {
            message: {
              message_id: 20,
              chat: { id: 77 },
              document: { file_id: "found-file", file_name: "found.json" },
            },
          },
          {
            message: {
              message_id: 21,
              chat: { id: 77 },
              document: {
                file_id: "stats-file",
                file_name: "daftar-al-duyun-stats-2026-12-07.json",
              },
            },
          },
        ],
      }),
    };
  throw new Error(`unexpected URL ${url}`);
};
try {
  const stored = await downloadTelegramBackup({
    token: "123:token",
    chatId: "77",
    fileId: "stored-file",
  });
  assert.equal(stored.fileId, "stored-file");
  assert.equal(stored.name, "backup.json");
  assert.deepEqual(stored.state, backupState);
  assert.ok(requested.some((url) => url.includes("file_id=stored-file")));

  const discovered = await downloadTelegramBackup({
    token: "123:token",
    chatId: "77",
  });
  assert.equal(discovered.fileId, "found-file");
  assert.equal(discovered.name, "found.json");

  const stats = await downloadTelegramStats({ token: "123:token", chatId: "77" });
  assert.equal(stats.fileId, "stats-file");
  assert.equal(stats.stats.format, "daftar-al-duyun-stats");
  assert.ok(requested.some((url) => url.includes("file_id=stats-file")));
} finally {
  globalThis.fetch = originalFetch;
}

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

console.log("ok - extension parsers, catalog validation, install state, Telegram database/statistics download, and backup redaction");
console.log("20/20 passed");
