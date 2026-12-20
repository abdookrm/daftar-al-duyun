import { installedIds } from "./extensions-core.js";
import {
  CURRENCY_CODES,
  defaultSecondaryCurrency,
  normalizeCurrencyCode,
} from "./currencies.js";
import { P2P_CURRENCY_CODES, isP2PCurrency } from "./currency-source.js";
import {
  COMMODITY_GROUPS,
  CRYPTO_GROUPS,
  DEFAULT_GROUPS,
  INDEX_GROUPS,
  LEGACY_MARKET_IDS,
  STOCK_GROUPS,
  groupOptions,
} from "./extensions/groups.js";

export { CURRENCY_CODES };

const CURRENCY_OPTIONS = CURRENCY_CODES.map((code) => [code, code]);
const REFERENCE_SYMBOLS = [
  "USD",
  "SDG",
  "SAR",
  "AED",
  "EGP",
  "EUR",
  "GBP",
  "TRY",
  "QAR",
  "KWD",
  "JOD",
];
const SOURCE_OPTIONS = [
  ["exchangerate-api", "ExchangeRate-API"],
  ["binance-p2p", "Binance P2P"],
  ["p2p-army", "P2P Army"],
];
const PARALLEL_SOURCES = new Set(["binance-p2p", "p2p-army"]);
const CRYPTO_SOURCE_OPTIONS = [
  ["coinpaprika", "CoinPaprika"],
  ["coingecko", "CoinGecko"],
];
const MARKET_SOURCE_OPTIONS = [
  ["auto", "تلقائي"],
  ["tradingview", "TradingView"],
  ["yahoo", "Yahoo Finance"],
];

export const LEGACY_CURRENCY_IDS = {
  "currency-usd": "currency-rates",
  "currency-sdg": "currency-rates",
  "currency-eur": "currency-rates",
  "currency-compare": "currency-rates",
  "currency-p2p": "currency-rates",
  "currency-usdt-sdg-p2p": "currency-rates",
  "currency-usdt-sdg-p2p-army": "currency-rates",
  "currency-usdt-egp-p2p": "currency-rates",
  "currency-usdt-sar-p2p": "currency-rates",
};

export const LEGACY_EXTENSION_IDS = {
  ...LEGACY_CURRENCY_IDS,
  ...LEGACY_MARKET_IDS,
};

const MARKET_CONFIG = {
  "crypto-markets": {
    groups: CRYPTO_GROUPS,
    defaultGroup: DEFAULT_GROUPS["crypto-markets"],
    sources: ["coinpaprika", "coingecko"],
    defaultSource: "coinpaprika",
  },
  "stock-markets": {
    groups: STOCK_GROUPS,
    defaultGroup: DEFAULT_GROUPS["stock-markets"],
    sources: ["auto", "tradingview", "yahoo"],
    defaultSource: "auto",
  },
  "market-indices": {
    groups: INDEX_GROUPS,
    defaultGroup: DEFAULT_GROUPS["market-indices"],
    sources: ["auto", "tradingview", "yahoo"],
    defaultSource: "auto",
  },
  "commodity-markets": {
    groups: COMMODITY_GROUPS,
    defaultGroup: DEFAULT_GROUPS["commodity-markets"],
    sources: ["auto", "tradingview", "yahoo"],
    defaultSource: "auto",
  },
};

export const UNIFIED_EXTENSIONS = [
  {
    id: "currency-rates",
    type: "currency",
    category: "currency",
    version: "2.0.0",
    name: "Currency rates",
    nameAr: "أسعار العملات",
    description:
      "Official reference rates and parallel-market prices in one extension, with a currency converter.",
    descriptionAr:
      "أسعار مرجعية رسمية وأسعار سوق موازٍ في إضافة واحدة، مع محول عملات.",
    provider: "ExchangeRate-API",
    license: "Free / open data",
    homepage: "https://www.exchangerate-api.com/docs/free",
    config: {
      source: "exchangerate-api",
      asset: "USDT",
      tradeType: "BUY",
      rows: 10,
    },
    configOptions: {
      source: { label: "المصدر", options: SOURCE_OPTIONS },
      base: { label: "العملة الأساسية", options: CURRENCY_OPTIONS },
      quote: { label: "العملة المقارنة", options: CURRENCY_OPTIONS },
    },
  },
  {
    id: "crypto-markets",
    type: "crypto",
    category: "crypto",
    version: "2.0.0",
    name: "Crypto markets",
    nameAr: "أسواق العملات المشفرة",
    description:
      "Prices and 24-hour change for major crypto groups from CoinPaprika or CoinGecko, with a crypto converter.",
    descriptionAr:
      "أسعار وتغير 24 ساعة لمجموعات العملات المشفرة من CoinPaprika أو CoinGecko، مع محول عملات مشفرة.",
    provider: "CoinPaprika",
    license: "Free API / no key",
    homepage: "https://coinpaprika.com/api/",
    config: {
      source: "coinpaprika",
      group: DEFAULT_GROUPS["crypto-markets"],
    },
    configOptions: {
      source: { label: "المصدر", options: CRYPTO_SOURCE_OPTIONS },
      group: { label: "النوع", options: groupOptions(CRYPTO_GROUPS) },
    },
  },
  {
    id: "stock-markets",
    type: "stocks",
    category: "stocks",
    version: "2.0.0",
    name: "Stock markets",
    nameAr: "أسواق الأسهم",
    description:
      "Quotes for US, Arab, Asian, and European stocks from TradingView with Yahoo Finance fallback.",
    descriptionAr:
      "أسعار الأسهم الأمريكية والعربية والآسيوية والأوروبية من TradingView مع بديل Yahoo Finance.",
    provider: "TradingView / Yahoo Finance",
    license: "Public endpoint / unofficial",
    homepage: "https://www.tradingview.com",
    config: {
      source: "auto",
      group: DEFAULT_GROUPS["stock-markets"],
    },
    configOptions: {
      source: { label: "المصدر", options: MARKET_SOURCE_OPTIONS },
      group: { label: "النوع", options: groupOptions(STOCK_GROUPS) },
    },
  },
  {
    id: "market-indices",
    type: "stocks",
    category: "indices",
    version: "2.0.0",
    name: "Market indices",
    nameAr: "مؤشرات الأسواق",
    description:
      "Global, Arab, and financial market indicators from TradingView with Yahoo Finance fallback.",
    descriptionAr:
      "المؤشرات العالمية والعربية والمؤشرات المالية من TradingView مع بديل Yahoo Finance.",
    provider: "TradingView / Yahoo Finance",
    license: "Public endpoint / unofficial",
    homepage: "https://www.tradingview.com",
    config: {
      source: "auto",
      group: DEFAULT_GROUPS["market-indices"],
    },
    configOptions: {
      source: { label: "المصدر", options: MARKET_SOURCE_OPTIONS },
      group: { label: "النوع", options: groupOptions(INDEX_GROUPS) },
    },
  },
  {
    id: "commodity-markets",
    type: "stocks",
    category: "commodities",
    version: "2.0.0",
    name: "Commodities",
    nameAr: "السلع",
    description:
      "Metals, energy, and agricultural futures from TradingView with Yahoo Finance fallback.",
    descriptionAr:
      "المعادن والطاقة والسلع الزراعية من TradingView مع بديل Yahoo Finance.",
    provider: "TradingView / Yahoo Finance",
    license: "Public endpoint / unofficial",
    homepage: "https://www.tradingview.com",
    config: {
      source: "auto",
      group: DEFAULT_GROUPS["commodity-markets"],
    },
    configOptions: {
      source: { label: "المصدر", options: MARKET_SOURCE_OPTIONS },
      group: { label: "النوع", options: groupOptions(COMMODITY_GROUPS) },
    },
  },
];

const UNIFIED_IDS = new Set(UNIFIED_EXTENSIONS.map((item) => item.id));

export function migrateInstalledIds(ids) {
  return Array.from(
    new Set(
      (Array.isArray(ids) ? ids : [])
        .map((id) => LEGACY_EXTENSION_IDS[id] || id)
        .filter((id) => typeof id === "string" && id),
    ),
  );
}

const isParallelSource = (source) => PARALLEL_SOURCES.has(source);

function mergeLegacyCurrencyConfigs(configs) {
  const merged = { ...(configs?.["currency-rates"] || {}) };
  let sawCompare = false;
  let sawParallel = false;
  for (const [id, config] of Object.entries(configs || {})) {
    if (!LEGACY_CURRENCY_IDS[id] || id === "currency-rates") continue;
    if (id === "currency-compare") {
      sawCompare = true;
      if (config.base) merged.base = config.base;
      if (config.quote) merged.quote = config.quote;
      continue;
    }
    if (id === "currency-p2p" || id.includes("p2p")) {
      sawParallel = true;
      if (config.fiat) merged.fiat = config.fiat;
      if (config.asset) merged.asset = config.asset;
      if (config.tradeType) merged.tradeType = config.tradeType;
      if (config.rows) merged.rows = config.rows;
      merged.source = id.includes("army")
        ? "p2p-army"
        : config.source || merged.source;
      continue;
    }
    if (!merged.base && config.base) merged.base = config.base;
  }
  if (sawParallel && !sawCompare && !merged.source) {
    merged.source = "binance-p2p";
  }
  if (!merged.source) merged.source = "exchangerate-api";
  return merged;
}

const MARKET_SOURCES = new Set(["auto", "tradingview", "yahoo"]);
const CRYPTO_SOURCES = new Set(["coinpaprika", "coingecko"]);

function legacyMarketConfigPatch(id, config) {
  const target = LEGACY_MARKET_IDS[id];
  if (!target) return null;
  const patch = { group: id };
  if (target === "crypto-markets" && CRYPTO_SOURCES.has(config?.source)) {
    patch.source = config.source;
  }
  if (target !== "crypto-markets" && MARKET_SOURCES.has(config?.source)) {
    patch.source = config.source;
  }
  return patch;
}

export function migrateExtensionSettings(settings) {
  const current = installedIds(settings);
  const migrated = migrateInstalledIds(current);
  const configs = settings?.extensions?.configs || {};
  const legacyConfigIds = Object.keys(configs).filter(
    (id) => LEGACY_EXTENSION_IDS[id] && LEGACY_EXTENSION_IDS[id] !== id,
  );
  const hasLegacyConfig = legacyConfigIds.length > 0;
  const changedIds = JSON.stringify(current) !== JSON.stringify(migrated);
  if (!changedIds && !hasLegacyConfig) return settings;

  const nextConfigs = { ...configs };
  if (hasLegacyConfig) {
    const currencyLegacy = legacyConfigIds.filter(
      (id) => LEGACY_EXTENSION_IDS[id] === "currency-rates",
    );
    if (currencyLegacy.length) {
      nextConfigs["currency-rates"] = mergeLegacyCurrencyConfigs(configs);
      for (const id of currencyLegacy) delete nextConfigs[id];
    }
    for (const id of legacyConfigIds) {
      const target = LEGACY_EXTENSION_IDS[id];
      if (target === "currency-rates") continue;
      const patch = legacyMarketConfigPatch(id, configs[id]);
      nextConfigs[target] = { ...(nextConfigs[target] || {}), ...patch };
      delete nextConfigs[id];
    }
  }

  return {
    ...(settings || {}),
    extensions: {
      ...(settings?.extensions || {}),
      installed: migrated,
      configs: nextConfigs,
    },
  };
}

export function unifiedCatalog(catalog) {
  const legacy = new Set(Object.keys(LEGACY_EXTENSION_IDS));
  return [
    ...UNIFIED_EXTENSIONS,
    ...(Array.isArray(catalog) ? catalog : []).filter(
      (item) => item && !legacy.has(item.id) && !UNIFIED_IDS.has(item.id),
    ),
  ];
}

export function extensionConfig(settings, id) {
  return settings?.extensions?.configs?.[id] || {};
}

export function setExtensionConfig(settings, id, patch) {
  const current = settings?.extensions?.configs || {};
  return {
    ...(settings || {}),
    extensions: {
      ...(settings?.extensions || {}),
      configs: {
        ...current,
        [id]: { ...(current[id] || {}), ...(patch || {}) },
      },
    },
  };
}

export function effectiveConfig(extension, settings) {
  const stored = extensionConfig(settings, extension?.id);
  const config = { ...(extension?.config || {}), ...stored };
  if (extension?.id === "currency-rates") {
    const ledger = normalizeCurrencyCode(
      settings?.settings?.currency || settings?.currency || "USD",
    );
    const source = isParallelSource(config.source)
      ? config.source
      : "exchangerate-api";
    config.source = source;
    config.asset = "USDT";
    config.tradeType = "BUY";
    config.rows = Math.max(1, Math.min(20, Number(config.rows) || 10));
    if (isParallelSource(source)) {
      const asset = "USDT";
      const code = (value) =>
        String(value || "")
          .trim()
          .toUpperCase();
      const supported = (value) => {
        const normalized = code(value);
        return isP2PCurrency(normalized) ? normalized : "";
      };
      const ledgerCode = supported(ledger);
      const legacyFiat = supported(config.fiat);
      let base = supported(config.base);
      let quote = supported(config.quote);
      if (!base && !quote && legacyFiat) {
        base = legacyFiat;
        quote = asset;
      }
      if (!base) {
        base =
          [legacyFiat, ledgerCode, P2P_CURRENCY_CODES[0], "USD"].find(
            (value) => value && value !== quote,
          ) || "USD";
      }
      if (!quote || quote === base) {
        quote =
          [
            legacyFiat,
            ledgerCode,
            normalizeCurrencyCode(defaultSecondaryCurrency(base), ""),
            ...P2P_CURRENCY_CODES,
            asset,
          ].find((value) => value && value !== base) ||
          (base === "USD" ? "EUR" : "USD");
      }
      config.base = base;
      config.quote = quote;
      config.fiat =
        [base, quote, legacyFiat].find((value) => value && value !== asset) ||
        base;
      config.fiats = [
        ...new Set([base, quote].filter((value) => value !== asset)),
      ];
      config.asset = asset;
      config.symbols = ["USDT"];
    } else {
      const base = normalizeCurrencyCode(config.base, ledger);
      let quote = normalizeCurrencyCode(
        config.quote,
        defaultSecondaryCurrency(base),
      );
      if (quote === base) quote = defaultSecondaryCurrency(base);
      config.base = base;
      config.quote = quote;
      config.fiat = normalizeCurrencyCode(config.fiat, base);
      config.symbols = REFERENCE_SYMBOLS.filter((code) => code !== base);
    }
  } else if (MARKET_CONFIG[extension?.id]) {
    const market = MARKET_CONFIG[extension.id];
    const groupKey = market.groups[config.group]
      ? config.group
      : market.defaultGroup;
    const group = market.groups[groupKey];
    config.group = groupKey;
    config.source = market.sources.includes(config.source)
      ? config.source
      : market.defaultSource;
    config.symbols = [...group.symbols];
    if (extension.id === "crypto-markets") {
      config.ids = [...group.ids];
      config.vs = "usd";
      config.labels =
        config.source === "coingecko"
          ? Object.fromEntries(
              group.ids.map((id, index) => [id, group.symbols[index] || id]),
            )
          : Object.fromEntries(group.symbols.map((symbol) => [symbol, symbol]));
    } else {
      config.labels = { ...(group.labels || {}) };
    }
  }
  return config;
}

export function applyExtensionConfig(extension, settings) {
  if (!extension) return extension;
  const config = effectiveConfig(extension, settings);
  let provider = extension.provider;
  if (extension.id === "currency-rates") {
    provider =
      config.source === "p2p-army"
        ? "P2P Army"
        : config.source === "binance-p2p"
          ? "Binance P2P"
          : "ExchangeRate-API";
  } else if (extension.id === "crypto-markets") {
    provider = config.source === "coingecko" ? "CoinGecko" : "CoinPaprika";
  } else if (MARKET_CONFIG[extension.id]) {
    provider =
      config.source === "yahoo"
        ? "Yahoo Finance"
        : config.source === "tradingview"
          ? "TradingView"
          : "TradingView / Yahoo Finance";
  }
  return { ...extension, config, provider };
}

export function buildEffectiveExtensions(catalog, settings) {
  const ids = new Set(migrateInstalledIds(installedIds(settings)));
  return unifiedCatalog(catalog)
    .filter((item) => ids.has(item.id))
    .map((item) => applyExtensionConfig(item, settings));
}

export function extensionConfigSignature(settings) {
  return JSON.stringify(settings?.extensions?.configs || {});
}
