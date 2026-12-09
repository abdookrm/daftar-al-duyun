import { installedIds } from "./extensions-core.js";

export const CURRENCY_CODES = [
  "USD",
  "SDG",
  "EUR",
  "GBP",
  "SAR",
  "AED",
  "EGP",
  "TRY",
  "QAR",
  "KWD",
  "JOD",
  "CNY",
  "INR",
  "CAD",
  "AUD",
  "CHF",
  "JPY",
];

const CURRENCY_OPTIONS = CURRENCY_CODES.map((code) => [code, code]);
const P2P_FIATS = ["SDG", "EGP", "SAR", "AED", "USD", "QAR", "KWD", "JOD"];
const P2P_FIAT_OPTIONS = P2P_FIATS.map((code) => [code, code]);

export const LEGACY_CURRENCY_IDS = {
  "currency-usd": "currency-rates",
  "currency-sdg": "currency-rates",
  "currency-eur": "currency-rates",
  "currency-usdt-sdg-p2p": "currency-p2p",
  "currency-usdt-sdg-p2p-army": "currency-p2p",
  "currency-usdt-egp-p2p": "currency-p2p",
  "currency-usdt-sar-p2p": "currency-p2p",
};

export const UNIFIED_EXTENSIONS = [
  {
    id: "currency-rates",
    type: "currency",
    category: "currency",
    version: "1.1.0",
    name: "Currency rates",
    nameAr: "أسعار العملات",
    description:
      "Daily reference rates for the selected base currency against the other currencies. No key required.",
    descriptionAr:
      "أسعار مرجعية يومية للعملة الأساسية المختارة مقابل بقية العملات، دون الحاجة إلى مفتاح.",
    provider: "ExchangeRate-API",
    license: "Free / open data",
    homepage: "https://www.exchangerate-api.com/docs/free",
    config: { base: "USD", symbols: CURRENCY_CODES.filter((code) => code !== "USD") },
    configOptions: {
      base: { label: "العملة الأساسية", options: CURRENCY_OPTIONS },
    },
  },
  {
    id: "currency-compare",
    type: "currency",
    category: "currency",
    version: "1.0.0",
    name: "Currency comparison",
    nameAr: "مقارنة أسعار العملات",
    description:
      "Convert one currency into another using daily reference rates. Choose both currencies.",
    descriptionAr:
      "حوّل عملة إلى أخرى باستخدام الأسعار المرجعية اليومية، مع اختيار العملتين.",
    provider: "ExchangeRate-API",
    license: "Free / open data",
    homepage: "https://www.exchangerate-api.com/docs/free",
    config: { base: "USD", quote: "SDG", symbols: ["SDG"] },
    configOptions: {
      base: { label: "العملة الأساسية", options: CURRENCY_OPTIONS },
      quote: { label: "العملة المقارنة", options: CURRENCY_OPTIONS },
    },
  },
  {
    id: "currency-p2p",
    type: "currency",
    category: "currency",
    version: "1.1.0",
    name: "USDT parallel-market price",
    nameAr: "سعر USDT في السوق الموازي",
    description:
      "USDT buy/sell prices from Binance P2P or the P2P Army fallback. Choose the fiat currency.",
    descriptionAr:
      "أسعار شراء وبيع USDT من Binance P2P أو بديل P2P Army، مع اختيار العملة المحلية.",
    provider: "Binance P2P",
    license: "Public endpoint / unofficial",
    homepage: "https://p2p.binance.com",
    config: {
      source: "binance-p2p",
      asset: "USDT",
      fiat: "SDG",
      tradeType: "BUY",
      rows: 10,
    },
    configOptions: {
      source: {
        label: "المصدر",
        options: [
          ["binance-p2p", "Binance P2P"],
          ["p2p-army", "P2P Army"],
        ],
      },
      fiat: { label: "العملة", options: P2P_FIAT_OPTIONS },
    },
  },
];

const UNIFIED_IDS = new Set(UNIFIED_EXTENSIONS.map((item) => item.id));

export function migrateInstalledIds(ids) {
  return Array.from(
    new Set(
      (Array.isArray(ids) ? ids : [])
        .map((id) => LEGACY_CURRENCY_IDS[id] || id)
        .filter((id) => typeof id === "string" && id),
    ),
  );
}

export function migrateExtensionSettings(settings) {
  const current = installedIds(settings);
  const migrated = migrateInstalledIds(current);
  if (JSON.stringify(current) === JSON.stringify(migrated)) return settings;
  return {
    ...(settings || {}),
    extensions: {
      ...(settings?.extensions || {}),
      installed: migrated,
    },
  };
}

export function unifiedCatalog(catalog) {
  const legacy = new Set(Object.keys(LEGACY_CURRENCY_IDS));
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
    const base = String(config.base || "USD").toUpperCase();
    config.base = base;
    config.symbols = CURRENCY_CODES.filter((code) => code !== base);
  }
  if (extension?.id === "currency-compare") {
    const base = String(config.base || "USD").toUpperCase();
    let quote = String(config.quote || "SDG").toUpperCase();
    if (quote === base) quote = CURRENCY_CODES.find((code) => code !== base);
    config.base = base;
    config.quote = quote;
    config.symbols = [quote];
  }
  if (extension?.id === "currency-p2p") {
    const source = config.source === "p2p-army" ? "p2p-army" : "binance-p2p";
    config.source = source;
    config.asset = "USDT";
    config.fiat = String(config.fiat || "SDG").toUpperCase();
    config.tradeType = "BUY";
    config.rows = Math.max(1, Math.min(20, Number(config.rows) || 10));
  }
  return config;
}

export function applyExtensionConfig(extension, settings) {
  if (!extension) return extension;
  const config = effectiveConfig(extension, settings);
  return {
    ...extension,
    config,
    provider:
      extension.id === "currency-p2p" && config.source === "p2p-army"
        ? "P2P Army"
        : extension.provider,
  };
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
