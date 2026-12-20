import assert from "node:assert/strict";
import {
  DEFAULT_CATALOG,
  normalizeCatalog,
  parseBinanceP2P,
  parseCoinPaprikaPrices,
  parseCryptoPrices,
  parseCurrencyRates,
  parseStockQuote,
  parseTradingViewQuotes,
  tradingViewSymbol,
  setInstalled,
  installedIds,
} from "../src/extensions-core.js";
import {
  applyExtensionConfig,
  buildEffectiveExtensions,
  effectiveConfig,
  migrateExtensionSettings,
  setExtensionConfig,
  unifiedCatalog,
} from "../src/extensions-unified.js";
import { parseP2PArmyPage } from "../src/extensions.js";
import { isP2PCurrency, p2pCurrencyOptions } from "../src/currency-source.js";
import {
  currencyConverterOptions,
  currencyRatesFor,
  defaultCurrencyPair,
} from "../src/currency-converter-core.js";
import {
  convertCrypto,
  cryptoAssetsFor,
  cryptoPair,
  cryptoRatesFor,
} from "../src/crypto-converter-core.js";
import {
  backupTimestamp,
  parseTelegramChat,
  parseTelegramMe,
  parseTelegramBackup,
  downloadTelegramBackup,
  downloadTelegramStats,
  cleanupTelegramFiles,
  mergeTelegramFileHistory,
  redactBackupState,
  telegramErrorText,
} from "../src/cloud-core.js";

assert.equal(backupTimestamp(1765000000), 1765000000000);
assert.equal(backupTimestamp(1765000000000), 1765000000000);
assert.equal(
  backupTimestamp("2026-12-07T12:00:00.000Z"),
  Date.parse("2026-12-07T12:00:00.000Z"),
);
assert.equal(backupTimestamp(""), 0);

const currency = parseCurrencyRates(
  { rates: { SDG: 600.5, EUR: 0.92 } },
  { config: { base: "USD", symbols: ["SDG", "EUR"] } },
);
assert.equal(currency.length, 2);
assert.equal(currency[0].label, "USD → SDG");
assert.equal(currency[0].value, 600.5);

const referenceSource = {
  id: "currency-sdg",
  type: "currency",
  config: { base: "SDG", symbols: ["USD", "EUR"] },
};
const referenceRates = currencyRatesFor(referenceSource, {
  items: [
    { unit: "USD", value: 0.0017 },
    { unit: "EUR", value: 0.0016 },
  ],
});
assert.deepEqual(referenceRates, {
  base: "SDG",
  rates: { SDG: 1, USD: 0.0017, EUR: 0.0016 },
});
assert.deepEqual(
  currencyRatesFor(
    { ...referenceSource, config: { base: "EUR" } },
    { base: "SDG", items: [{ unit: "USD", value: 1.1 }] },
  ),
  { base: "EUR", rates: { EUR: 1 } },
);
assert.deepEqual(
  defaultCurrencyPair({
    base: referenceRates.base,
    available: Object.keys(referenceRates.rates),
    currency: "SDG",
    secondaryCurrency: "USD",
  }),
  { from: "SDG", to: "USD" },
);
assert.deepEqual(
  defaultCurrencyPair({
    base: "SDG",
    available: ["SDG"],
    currency: "SDG",
    secondaryCurrency: "USD",
  }),
  { from: "SDG", to: "USD" },
);
assert.deepEqual(
  defaultCurrencyPair({
    base: "SDG",
    available: ["SDG", "EUR", "USD"],
    currency: "SDG",
    secondaryCurrency: "EUR",
  }),
  { from: "SDG", to: "USD" },
);
assert.deepEqual(
  defaultCurrencyPair({
    base: "USD",
    available: ["USD", "SDG"],
    currency: "USD",
    secondaryCurrency: "SDG",
  }),
  { from: "USD", to: "SDG" },
);

const parallelSource = {
  id: "currency-p2p",
  type: "currency",
  config: { source: "binance-p2p", asset: "USDT", fiat: "SDG" },
};
const parallelRates = currencyRatesFor(parallelSource, {
  items: [
    { name: "Binance P2P · أفضل سعر (3)", unit: "SDG", value: 12000 },
    { name: "Binance P2P · متوسط السوق", unit: "SDG", value: 12100 },
    { name: "Binance P2P · أعلى سعر (3)", unit: "SDG", value: 12200 },
  ],
});
assert.deepEqual(parallelRates, {
  base: "USDT",
  rates: { USDT: 1, SDG: 12100 },
});
assert.deepEqual(
  defaultCurrencyPair({
    base: parallelRates.base,
    available: Object.keys(parallelRates.rates),
    currency: "SDG",
    secondaryCurrency: "USD",
  }),
  { from: "SDG", to: "USDT" },
);

const converterOptions = currencyConverterOptions("ar", ["SDG", "USD"]);
assert.ok(converterOptions.length > 100);
assert.deepEqual(converterOptions.slice(0, 2), [
  ["SDG", converterOptions[0][1]],
  ["USD", converterOptions[1][1]],
]);
assert.ok(converterOptions.some(([value]) => value === "EUR"));
const parallelOptions = currencyConverterOptions("ar", ["USDT", "SDG"]);
assert.ok(parallelOptions.some(([value]) => value === "USDT"));
assert.ok(parallelOptions.some(([value]) => value === "USD"));

const crypto = parseCryptoPrices(
  {
    bitcoin: { usd: 50000, usd_24h_change: 1.5 },
    ethereum: { usd: 3000, usd_24h_change: -0.5 },
  },
  {
    config: {
      ids: ["bitcoin", "ethereum"],
      labels: { bitcoin: "BTC" },
      vs: "usd",
    },
  },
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

const p2pAgent = parseBinanceP2P(
  {
    data: {
      items: [{ price: 12000 }, { price: 12333.5 }, { price: 11950 }],
    },
  },
  { config: { asset: "USDT", fiat: "SDG" } },
);
assert.equal(p2pAgent.length, 3);
assert.equal(p2pAgent[0].value, 11950);
assert.equal(p2pAgent[2].value, 12333.5);

assert.deepEqual(
  parseP2PArmyPage(
    "<table><tr><td>Binance P2P</td><td>12,478.68 / 12,268.27</td></tr></table>",
  ),
  { buy: 12478.68, sell: 12268.27 },
);
assert.equal(parseP2PArmyPage("<p>No quotes</p>"), null);

const history = mergeTelegramFileHistory(
  [
    { messageId: 1, kind: "database", fileName: "one.json" },
    { messageId: 2, kind: "stats", fileName: "old-stats.json" },
  ],
  [
    { messageId: 2, kind: "stats", fileName: "new-stats.json" },
    { messageId: 3, kind: "database", fileName: "three.json" },
  ],
  [1],
);
assert.deepEqual(
  history.map((item) => item.messageId),
  ["2", "3"],
);
assert.equal(history[0].fileName, "new-stats.json");

const telegramBackup = parseTelegramBackup(
  {
    ok: true,
    result: [
      {
        update_id: 1,
        message: {
          message_id: 10,
          chat: { id: 77 },
          document: {
            file_id: "old-file",
            file_name: "daftar-al-duyun-db-2026-12-01.json",
          },
        },
      },
      {
        update_id: 2,
        message: {
          message_id: 11,
          chat: { id: 88 },
          document: {
            file_id: "other-chat",
            file_name: "daftar-al-duyun-db-2026-12-02.json",
          },
        },
      },
      {
        update_id: 3,
        message: {
          message_id: 12,
          chat: { id: 77 },
          document: {
            file_id: "new-file",
            file_name: "daftar-al-duyun-db-2026-12-03.json",
          },
        },
      },
    ],
  },
  "77",
);
assert.equal(telegramBackup.fileId, "new-file");
assert.equal(telegramBackup.fileName, "daftar-al-duyun-db-2026-12-03.json");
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
const deletedMessages = [];
globalThis.fetch = async (url, options = {}) => {
  requested.push(String(url));
  if (String(url).includes("/deleteMessage")) {
    deletedMessages.push(JSON.parse(options.body).message_id);
    return { ok: true, json: async () => ({ ok: true, result: true }) };
  }
  if (String(url).includes("/getFile?"))
    return {
      ok: true,
      json: async () => ({
        ok: true,
        result: {
          file_path: String(url).includes("tx-only-file")
            ? "documents/tx-only.json"
            : String(url).includes("stats-file")
              ? "documents/stats.json"
              : "documents/backup.json",
        },
      }),
    };
  if (String(url).includes("/file/bot"))
    return {
      ok: true,
      text: async () =>
        JSON.stringify(
          String(url).includes("tx-only")
            ? { tx: [{ a: 10, c: 1 }] }
            : String(url).includes("stats")
              ? statsState
              : backupState,
        ),
    };
  if (String(url).includes("/getUpdates"))
    return {
      ok: true,
      json: async () => ({
        ok: true,
        result: [
          {
            message: {
              message_id: 17,
              chat: { id: 77 },
              from: { is_bot: true },
              document: {
                file_id: "old-stats",
                file_name: "daftar-al-duyun-stats-2026-12-04.json",
              },
            },
          },
          {
            message: {
              message_id: 18,
              chat: { id: 77 },
              from: { is_bot: true },
              document: {
                file_id: "old-db",
                file_name: "daftar-al-duyun-db-2026-12-05.json",
              },
            },
          },
          {
            message: {
              message_id: 19,
              chat: { id: 77 },
              from: { is_bot: true },
              document: {
                file_id: "new-db",
                file_name: "daftar-al-duyun-db-2026-12-06.json",
              },
            },
          },
          {
            message: {
              message_id: 21,
              chat: { id: 77 },
              from: { is_bot: true },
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

  await assert.rejects(
    () =>
      downloadTelegramBackup({
        token: "123:token",
        chatId: "77",
        fileId: "tx-only-file",
      }),
    /لا يحتوي بيانات/,
  );

  const discovered = await downloadTelegramBackup({
    token: "123:token",
    chatId: "77",
  });
  assert.equal(discovered.fileId, "new-db");
  assert.equal(discovered.name, "daftar-al-duyun-db-2026-12-06.json");

  const stats = await downloadTelegramStats({
    token: "123:token",
    chatId: "77",
  });
  assert.equal(stats.fileId, "stats-file");
  assert.equal(stats.stats.format, "daftar-al-duyun-stats");
  assert.ok(requested.some((url) => url.includes("file_id=stats-file")));

  const cleaned = await cleanupTelegramFiles({
    token: "123:token",
    chatId: "77",
    history: [
      {
        messageId: "5",
        kind: "database",
        chatId: "77",
        fileId: "older-db",
        fileName: "daftar-al-duyun-db-2026-12-01.json",
      },
    ],
  });
  assert.equal(cleaned.deleted, 3);
  assert.equal(cleaned.failed, 0);
  assert.equal(cleaned.kept.database.messageId, "19");
  assert.equal(cleaned.kept.stats.messageId, "21");
  assert.deepEqual(
    deletedMessages.sort((a, b) => a - b),
    [5, 17, 18],
  );
  assert.deepEqual(cleaned.history.map((item) => item.messageId).sort(), [
    "19",
    "21",
  ]);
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
assert.equal(
  parseStockQuote(
    { chart: { result: [{ meta: { symbol: "MISSING" } }] } },
    "MISSING",
  ),
  null,
);

assert.equal(tradingViewSymbol("AAPL"), "NASDAQ:AAPL");
assert.equal(tradingViewSymbol("2222.SR"), "TADAWUL:2222");
assert.equal(tradingViewSymbol("^GSPC"), "SP:SPX");
assert.equal(tradingViewSymbol("NASDAQ:AAPL"), "NASDAQ:AAPL");
for (const extension of DEFAULT_CATALOG.filter(
  (item) => item.type === "stocks",
)) {
  for (const symbol of extension.config.symbols)
    assert.match(tradingViewSymbol(symbol), /^[A-Z0-9]+:/, symbol);
}

const tradingView = parseTradingViewQuotes(
  {
    data: [
      {
        s: "NASDAQ:AAPL",
        d: ["AAPL", 354.05, 1.31, "USD", "Apple Inc."],
      },
      {
        s: "TADAWUL:2222",
        d: ["2222", 26.72, -0.22, "SAR", "Saudi Arabian Oil Co."],
      },
      {
        s: "SP:SPX",
        d: ["SPX", 7257.08, 0.47, null, "S&P 500"],
      },
    ],
  },
  { config: { symbols: ["AAPL", "2222.SR", "^GSPC", "MSFT"] } },
);
assert.equal(tradingView.length, 3);
assert.equal(tradingView[0].label, "AAPL");
assert.equal(tradingView[0].name, "Apple Inc.");
assert.equal(tradingView[0].value, 354.05);
assert.equal(tradingView[1].label, "2222.SR");
assert.equal(tradingView[1].unit, "SAR");
assert.equal(tradingView[2].label, "S&P 500");
assert.equal(tradingView[2].unit, "");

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
const defaultRates = effectiveConfig(
  unifiedCatalog(DEFAULT_CATALOG).find((item) => item.id === "currency-rates"),
  { settings: { currency: "SDG" } },
);
assert.equal(defaultRates.base, "SDG");
assert.equal(defaultRates.quote, "USD");
assert.equal(
  effectiveConfig(
    unifiedCatalog(DEFAULT_CATALOG).find(
      (item) => item.id === "currency-rates",
    ),
    { settings: { currency: "EUR" } },
  ).base,
  "EUR",
);

assert.deepEqual(
  unifiedCatalog(DEFAULT_CATALOG)
    .filter((item) => item.type === "currency")
    .map((item) => item.id),
  ["currency-rates"],
);
const mergedCurrency = unifiedCatalog(DEFAULT_CATALOG).find(
  (item) => item.id === "currency-rates",
);
assert.deepEqual(
  mergedCurrency.configOptions.source.options.map(([value]) => value),
  ["exchangerate-api", "binance-p2p", "p2p-army"],
);
const parallel = effectiveConfig(mergedCurrency, {
  settings: { currency: "SDG" },
  extensions: {
    configs: { "currency-rates": { source: "p2p-army", fiat: "EGP" } },
  },
});
assert.equal(parallel.source, "p2p-army");
assert.equal(parallel.base, "EGP");
assert.equal(parallel.quote, "USDT");
assert.equal(parallel.fiat, "EGP");
assert.equal(parallel.asset, "USDT");
assert.deepEqual(parallel.symbols, ["USDT"]);
const parallelDefault = effectiveConfig(mergedCurrency, {
  settings: { currency: "SDG" },
  extensions: { configs: { "currency-rates": { source: "p2p-army" } } },
});
assert.equal(parallelDefault.base, "SDG");
assert.equal(parallelDefault.quote, "USD");
assert.deepEqual(parallelDefault.fiats, ["SDG", "USD"]);
const parallelPair = effectiveConfig(mergedCurrency, {
  settings: { currency: "SDG" },
  extensions: {
    configs: {
      "currency-rates": {
        source: "binance-p2p",
        base: "ARS",
        quote: "EUR",
      },
    },
  },
});
assert.equal(parallelPair.base, "ARS");
assert.equal(parallelPair.quote, "EUR");
assert.deepEqual(parallelPair.fiats, ["ARS", "EUR"]);
const parallelInvalid = effectiveConfig(mergedCurrency, {
  settings: { currency: "SDG" },
  extensions: {
    configs: {
      "currency-rates": { source: "p2p-army", base: "KRW", quote: "ZZZ" },
    },
  },
});
assert.equal(parallelInvalid.base, "SDG");
assert.equal(parallelInvalid.quote, "USD");
assert.equal(isP2PCurrency("ARS"), true);
assert.equal(isP2PCurrency("EUR"), true);
assert.equal(isP2PCurrency("USDT"), true);
assert.equal(isP2PCurrency("KRW"), false);
const providerOptions = p2pCurrencyOptions("en").map(([code]) => code);
assert.ok(providerOptions.includes("ARS"));
assert.ok(providerOptions.includes("EUR"));
assert.ok(providerOptions.includes("USDT"));
assert.ok(!providerOptions.includes("KRW"));
const crossRates = currencyRatesFor(
  {
    config: {
      source: "binance-p2p",
      base: "ARS",
      quote: "EUR",
      asset: "USDT",
    },
  },
  {
    base: "USDT",
    fiats: ["ARS", "EUR"],
    rates: { USDT: 1, ARS: 1758.87, EUR: 0.95 },
  },
);
assert.equal(crossRates.base, "USDT");
assert.equal(crossRates.rates.ARS, 1758.87);
assert.equal(crossRates.rates.EUR, 0.95);
assert.ok(
  Math.abs(crossRates.rates.EUR / crossRates.rates.ARS - 0.0005401) < 0.0000001,
);
const parallelInverted = effectiveConfig(mergedCurrency, {
  settings: { currency: "SDG" },
  extensions: {
    configs: {
      "currency-rates": {
        source: "p2p-army",
        base: "USDT",
        quote: "EGP",
        fiat: "EGP",
      },
    },
  },
});
assert.equal(parallelInverted.base, "USDT");
assert.equal(parallelInverted.quote, "EGP");
assert.equal(parallelInverted.fiat, "EGP");
assert.deepEqual(parallelInverted.symbols, ["USDT"]);
const backToReference = effectiveConfig(mergedCurrency, {
  settings: { currency: "EUR" },
  extensions: {
    configs: {
      "currency-rates": {
        source: "exchangerate-api",
        base: "USDT",
        quote: "EGP",
        fiat: "EGP",
      },
    },
  },
});
assert.equal(backToReference.base, "EUR");
assert.equal(backToReference.quote, "EGP");

const unified = unifiedCatalog(DEFAULT_CATALOG);
assert.deepEqual(
  unified.map((item) => item.id),
  [
    "currency-rates",
    "crypto-markets",
    "stock-markets",
    "market-indices",
    "commodity-markets",
  ],
);
assert.ok(!unified.some((item) => item.id === "crypto-major"));
const cryptoMarkets = unified.find((item) => item.id === "crypto-markets");
assert.deepEqual(
  cryptoMarkets.configOptions.source.options.map(([value]) => value),
  ["coinpaprika", "coingecko"],
);
const cryptoDefaults = effectiveConfig(cryptoMarkets, {
  settings: { currency: "SDG" },
});
assert.equal(cryptoDefaults.source, "coinpaprika");
assert.equal(cryptoDefaults.group, "crypto-major");
assert.ok(cryptoDefaults.symbols.includes("BTC"));
assert.equal(cryptoDefaults.labels.BTC, "BTC");
assert.ok(cryptoDefaults.ids.includes("bitcoin"));
const cryptoGecko = effectiveConfig(cryptoMarkets, {
  extensions: {
    configs: {
      "crypto-markets": { source: "coingecko", group: "crypto-defi" },
    },
  },
});
assert.equal(cryptoGecko.source, "coingecko");
assert.equal(cryptoGecko.group, "crypto-defi");
assert.ok(cryptoGecko.symbols.includes("UNI"));
assert.ok(cryptoGecko.ids.includes("uniswap"));
assert.equal(cryptoGecko.labels.uniswap, "UNI");
assert.equal(
  applyExtensionConfig(cryptoMarkets, {
    extensions: {
      configs: { "crypto-markets": { source: "coingecko" } },
    },
  }).provider,
  "CoinGecko",
);
const stockMarkets = unified.find((item) => item.id === "stock-markets");
const stockDefaults = effectiveConfig(stockMarkets, {});
assert.equal(stockDefaults.source, "auto");
assert.equal(stockDefaults.group, "stocks-us-tech");
assert.ok(stockDefaults.symbols.includes("AAPL"));
const stockSaudi = effectiveConfig(stockMarkets, {
  extensions: {
    configs: { "stock-markets": { group: "stocks-saudi", source: "yahoo" } },
  },
});
assert.equal(stockSaudi.group, "stocks-saudi");
assert.ok(stockSaudi.symbols.includes("2222.SR"));
assert.equal(
  applyExtensionConfig(stockMarkets, {
    extensions: { configs: { "stock-markets": { source: "yahoo" } } },
  }).provider,
  "Yahoo Finance",
);
const marketIndices = unified.find((item) => item.id === "market-indices");
const arabIndices = effectiveConfig(marketIndices, {
  extensions: {
    configs: { "market-indices": { group: "indices-arab" } },
  },
});
assert.equal(arabIndices.group, "indices-arab");
assert.ok(arabIndices.symbols.includes("^TASI.SR"));
const financialIndices = effectiveConfig(marketIndices, {
  extensions: {
    configs: { "market-indices": { group: "indices-financial" } },
  },
});
assert.equal(financialIndices.group, "indices-financial");
assert.ok(financialIndices.symbols.includes("^VIX"));
assert.ok(financialIndices.symbols.includes("DX-Y.NYB"));
const commodityMarkets = unified.find(
  (item) => item.id === "commodity-markets",
);
const energy = effectiveConfig(commodityMarkets, {
  extensions: {
    configs: { "commodity-markets": { group: "commodities-energy" } },
  },
});
assert.equal(energy.group, "commodities-energy");
assert.ok(energy.symbols.includes("CL=F"));
const invalidMarket = effectiveConfig(stockMarkets, {
  extensions: {
    configs: { "stock-markets": { group: "missing", source: "missing" } },
  },
});
assert.equal(invalidMarket.group, "stocks-us-tech");
assert.equal(invalidMarket.source, "auto");

const migratedMarkets = migrateExtensionSettings({
  extensions: {
    installed: [
      "crypto-major",
      "stocks-us-tech",
      "indices-global",
      "commodities-metals",
    ],
    configs: {
      "crypto-major": { source: "coingecko" },
      "stocks-us-tech": {},
      "indices-global": {},
      "commodities-metals": {},
    },
  },
});
assert.deepEqual(migratedMarkets.extensions.installed, [
  "crypto-markets",
  "stock-markets",
  "market-indices",
  "commodity-markets",
]);
assert.equal(
  migratedMarkets.extensions.configs["crypto-markets"].group,
  "crypto-major",
);
assert.equal(
  migratedMarkets.extensions.configs["crypto-markets"].source,
  "coingecko",
);
assert.equal(
  migratedMarkets.extensions.configs["stock-markets"].group,
  "stocks-us-tech",
);
assert.equal(
  migratedMarkets.extensions.configs["market-indices"].group,
  "indices-global",
);
assert.equal(
  migratedMarkets.extensions.configs["commodity-markets"].group,
  "commodities-metals",
);
assert.equal(migratedMarkets.extensions.configs["crypto-major"], undefined);

const cryptoRates = cryptoRatesFor({
  items: [
    { label: "BTC", value: 60000 },
    { label: "ETH", value: 3000 },
    { label: "USDT", value: 1 },
  ],
});
assert.equal(cryptoRates.base, "USD");
assert.equal(cryptoRates.rates.BTC, 60000);
assert.equal(cryptoRates.rates.ETH, 3000);
assert.deepEqual(cryptoAssetsFor(cryptoRates.rates), ["BTC", "ETH", "USDT"]);
assert.deepEqual(
  cryptoPair({ available: ["BTC", "ETH"], from: "ETH", to: "BTC" }),
  { from: "ETH", to: "BTC" },
);
assert.deepEqual(
  cryptoPair({ available: ["BTC", "ETH"], from: "DOGE", to: "ETH" }),
  { from: "BTC", to: "ETH" },
);
assert.equal(convertCrypto(1, "BTC", "ETH", cryptoRates.rates), 0.05);
assert.equal(convertCrypto(1, "ETH", "BTC", cryptoRates.rates), 20);
assert.equal(convertCrypto(1, "BTC", "DOGE", cryptoRates.rates), null);

const migrated = migrateExtensionSettings({
  extensions: {
    installed: ["currency-compare", "currency-p2p"],
    configs: {
      "currency-compare": { base: "EUR", quote: "USD" },
      "currency-p2p": { source: "p2p-army", fiat: "EGP" },
    },
  },
});
assert.deepEqual(migrated.extensions.installed, ["currency-rates"]);
assert.equal(migrated.extensions.configs["currency-rates"].base, "EUR");
assert.equal(migrated.extensions.configs["currency-rates"].quote, "USD");
assert.equal(migrated.extensions.configs["currency-rates"].fiat, "EGP");
assert.equal(migrated.extensions.configs["currency-rates"].source, "p2p-army");
assert.equal(migrated.extensions.configs["currency-compare"], undefined);
assert.equal(migrated.extensions.configs["currency-p2p"], undefined);

const migratedArmy = migrateExtensionSettings({
  extensions: {
    installed: ["currency-usdt-sdg-p2p-army"],
    configs: { "currency-usdt-sdg-p2p-army": { fiat: "EGP" } },
  },
});
assert.equal(
  migratedArmy.extensions.configs["currency-rates"].source,
  "p2p-army",
);
assert.equal(migratedArmy.extensions.configs["currency-rates"].fiat, "EGP");

const configured = setExtensionConfig(settings, "currency-rates", {
  base: "EUR",
});
const configuredRates = buildEffectiveExtensions(
  DEFAULT_CATALOG,
  configured,
).find((item) => item.id === "currency-rates");
assert.equal(configuredRates.config.base, "EUR");
assert.ok(configuredRates.config.symbols.includes("USD"));
assert.ok(!configuredRates.config.symbols.includes("EUR"));
assert.equal(
  effectiveConfig({ id: "currency-rates", config: { base: "USD" } }, configured)
    .base,
  "EUR",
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
const codedChat = parseTelegramChat(
  {
    ok: true,
    result: [
      {
        message: {
          chat: { id: 55, type: "private" },
          from: { username: "owner", first_name: "Owner" },
          text: "/start ABC123",
        },
      },
    ],
  },
  "",
  "ABC123",
);
assert.equal(codedChat.chatId, "55");
assert.throws(
  () =>
    parseTelegramChat(
      {
        ok: true,
        result: [
          {
            message: {
              chat: { id: 56, type: "group", username: "public_group" },
              from: { username: "owner" },
              text: "/start ABC123",
            },
          },
        ],
      },
      "owner",
      "ABC123",
    ),
  /لم يتم العثور/,
);
const bot = parseTelegramMe({
  ok: true,
  result: {
    id: 123,
    is_bot: true,
    first_name: "Ledger",
    username: "ledger_bot",
  },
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

console.log(
  "ok - extension parsers, catalog validation, install state, Telegram database/statistics download, cleanup, and backup redaction",
);
console.log("22/22 passed");
