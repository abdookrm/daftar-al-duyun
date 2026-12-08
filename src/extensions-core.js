export const EXTENSION_TYPES = ["currency", "crypto", "stocks"];

export const DEFAULT_CATALOG = [
  {
    id: "currency-rates",
    type: "currency",
    version: "1.0.0",
    name: "Currency rates",
    nameAr: "أسعار العملات",
    description:
      "Daily reference rates from a free open endpoint. No key required.",
    descriptionAr:
      "أسعار مرجعية يومية من واجهة مجانية مفتوحة، دون الحاجة إلى مفتاح.",
    provider: "ExchangeRate-API",
    license: "Free / open data",
    homepage: "https://www.exchangerate-api.com/docs/free",
    config: {
      base: "USD",
      symbols: ["SDG", "SAR", "AED", "EGP", "EUR"],
    },
  },
  {
    id: "crypto-prices",
    type: "crypto",
    version: "1.0.0",
    name: "Crypto prices",
    nameAr: "أسعار العملات المشفرة",
    description:
      "Bitcoin and Ethereum spot prices from CoinGecko's public API. No key required for light use.",
    descriptionAr:
      "أسعار بيتكوين وإيثريوم من واجهة CoinGecko العامة، دون مفتاح للاستخدام الخفيف.",
    provider: "CoinGecko",
    license: "Public API / free tier",
    homepage: "https://www.coingecko.com/en/api",
    config: {
      ids: ["bitcoin", "ethereum"],
      labels: { bitcoin: "BTC", ethereum: "ETH" },
      vs: "usd",
    },
  },
  {
    id: "stock-quotes",
    type: "stocks",
    version: "1.0.0",
    name: "Stock quotes",
    nameAr: "أسعار الأسهم",
    description:
      "Daily stock quotes from Yahoo Finance's public chart endpoint. Unofficial and may be rate-limited.",
    descriptionAr:
      "أسعار أسهم يومية من واجهة Yahoo Finance العامة. غير رسمية وقد تتأثر بحدود الطلبات.",
    provider: "Yahoo Finance",
    license: "Public endpoint / unofficial",
    homepage: "https://finance.yahoo.com",
    config: {
      symbols: ["AAPL", "MSFT", "TSLA"],
    },
  },
];

const clean = (value, fallback = "") =>
  typeof value === "string" ? value.trim() : fallback;

export function normalizeExtension(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = clean(raw.id);
  if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(id)) return null;
  const type = clean(raw.type);
  if (!EXTENSION_TYPES.includes(type)) return null;
  const config =
    raw.config && typeof raw.config === "object" && !Array.isArray(raw.config)
      ? raw.config
      : {};
  return {
    id,
    type,
    version: clean(raw.version, "1.0.0"),
    name: clean(raw.name, id),
    nameAr: clean(raw.nameAr, clean(raw.name, id)),
    description: clean(raw.description),
    descriptionAr: clean(raw.descriptionAr, clean(raw.description)),
    provider: clean(raw.provider),
    license: clean(raw.license),
    homepage: clean(raw.homepage),
    config,
  };
}

export function normalizeCatalog(raw) {
  const list = Array.isArray(raw) ? raw : raw?.extensions;
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list
    .map(normalizeExtension)
    .filter((item) => item && !seen.has(item.id) && seen.add(item.id))
    .slice(0, 50);
}

export function installedIds(settings) {
  const ids = settings?.extensions?.installed;
  return Array.isArray(ids)
    ? ids.filter((id) => typeof id === "string")
    : [];
}

export function isInstalled(settings, id) {
  return installedIds(settings).includes(id);
}

export function setInstalled(settings, id, installed) {
  const current = installedIds(settings);
  const next = installed
    ? Array.from(new Set([...current, id]))
    : current.filter((item) => item !== id);
  return {
    ...(settings || {}),
    extensions: {
      ...(settings?.extensions || {}),
      installed: next,
    },
  };
}

const number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export function parseCurrencyRates(payload, extension) {
  const base = String(extension?.config?.base || "USD").toUpperCase();
  const symbols = Array.isArray(extension?.config?.symbols)
    ? extension.config.symbols.map((item) => String(item).toUpperCase())
    : [];
  const rates = payload?.rates;
  if (!rates || typeof rates !== "object") return [];
  return symbols
    .map((code) => ({
      label: `${base} → ${code}`,
      name: code,
      value: number(rates[code]),
      unit: code,
      change: null,
    }))
    .filter((item) => item.value !== null);
}

export function parseCryptoPrices(payload, extension) {
  const ids = Array.isArray(extension?.config?.ids)
    ? extension.config.ids.map(String)
    : [];
  const vs = String(extension?.config?.vs || "usd").toLowerCase();
  const labels = extension?.config?.labels || {};
  return ids
    .map((id) => ({
      label: String(labels[id] || id).toUpperCase(),
      name: id,
      value: number(payload?.[id]?.[vs]),
      unit: vs.toUpperCase(),
      change: number(payload?.[id]?.[`${vs}_24h_change`]),
    }))
    .filter((item) => item.value !== null);
}

export function parseStockQuote(payload, symbol) {
  const meta = payload?.chart?.result?.[0]?.meta;
  if (!meta) return null;
  return {
    label: String(meta.symbol || symbol).toUpperCase(),
    name: String(meta.shortName || meta.symbol || symbol),
    value: number(meta.regularMarketPrice),
    unit: String(meta.currency || "").toUpperCase(),
    change: number(meta.regularMarketChangePercent),
  };
}
