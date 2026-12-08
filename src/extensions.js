import {
  DEFAULT_CATALOG,
  normalizeCatalog,
  parseBinanceP2P,
  parseCoinPaprikaPrices,
  parseCryptoPrices,
  parseCurrencyRates,
  parseStockQuote,
} from "./extensions-core.js";

export const CATALOG_URL =
  "https://raw.githubusercontent.com/abdookrm/daftar-al-duyun/main/extensions/catalog.json";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchJson = async (url, timeout = 12000, attempt = 0) => {
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeout)
    : null;
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller?.signal,
    });
    if (response.status === 429 && attempt < 2) {
      await sleep(1500 * (attempt + 1));
      return fetchJson(url, timeout, attempt + 1);
    }
    if (!response.ok) {
      if (response.status >= 500 && attempt < 2) {
        await sleep(1000 * (attempt + 1));
        return fetchJson(url, timeout, attempt + 1);
      }
      const error = new Error(`HTTP ${response.status}`);
      error.retryable = false;
      throw error;
    }
    return await response.json();
  } catch (error) {
    if (error?.retryable === false || attempt >= 2) throw error;
    await sleep(1000 * (attempt + 1));
    return fetchJson(url, timeout, attempt + 1);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

let cryptoQueue = Promise.resolve();
const fetchCryptoJson = (url) => {
  const request = cryptoQueue.then(() => fetchJson(url));
  cryptoQueue = request
    .catch(() => {})
    .then(() => sleep(1200));
  return request;
};

let stockQueue = Promise.resolve();
const fetchStockJson = (url) => {
  const request = stockQueue.then(() => fetchJson(url));
  stockQueue = request
    .catch(() => {})
    .then(() => sleep(150));
  return request;
};

let paprikaCache = { at: 0, payload: null };
const fetchPaprika = async () => {
  if (paprikaCache.payload && Date.now() - paprikaCache.at < 60000)
    return paprikaCache.payload;
  const payload = await fetchJson(
    "https://api.coinpaprika.com/v1/tickers?quotes=USD",
  );
  paprikaCache = { at: Date.now(), payload };
  return payload;
};

const fetchBinanceP2P = async (config = {}) => {
  const request = async (tradeType) => {
    const controller =
      typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const response = await fetch(
        "https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search",
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            page: 1,
            rows: Math.max(1, Math.min(20, Number(config.rows) || 10)),
            payTypes: [],
            publisherType: null,
            asset: String(config.asset || "USDT").toUpperCase(),
            fiat: String(config.fiat || "SDG").toUpperCase(),
            tradeType,
          }),
          signal: controller?.signal,
        },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  const tradeType = String(config.tradeType || "BUY").toUpperCase();
  let payload = await request(tradeType);
  if (!Array.isArray(payload?.data) || !payload.data.length)
    payload = await request(tradeType === "BUY" ? "SELL" : "BUY");
  return payload;
};

export async function fetchExtensionCatalog() {
  try {
    const remote = normalizeCatalog(await fetchJson(CATALOG_URL));
    if (!remote.length) return DEFAULT_CATALOG;
    const ids = new Set(remote.map((item) => item.id));
    return [...remote, ...DEFAULT_CATALOG.filter((item) => !ids.has(item.id))];
  } catch (error) {
    return DEFAULT_CATALOG;
  }
}

export async function fetchExtensionData(extension) {
  const fetchedAt = new Date().toISOString();
  if (extension.type === "currency") {
    if (extension.config?.source === "binance-p2p") {
      const payload = await fetchBinanceP2P(extension.config);
      return {
        fetchedAt,
        source: extension.provider,
        items: parseBinanceP2P(payload, extension),
      };
    }
    const base = String(extension.config?.base || "USD").toUpperCase();
    const payload = await fetchJson(
      `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`,
    );
    return {
      fetchedAt,
      source: extension.provider,
      items: parseCurrencyRates(payload, extension),
    };
  }
  if (extension.type === "crypto") {
    if (extension.config?.source === "coinpaprika") {
      const payload = await fetchPaprika();
      return {
        fetchedAt,
        source: extension.provider,
        items: parseCoinPaprikaPrices(payload, extension),
      };
    }
    const ids = (extension.config?.ids || []).map(String).join(",");
    const vs = String(extension.config?.vs || "usd").toLowerCase();
    const payload = await fetchCryptoJson(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        ids,
      )}&vs_currencies=${encodeURIComponent(vs)}&include_24hr_change=true`,
    );
    return {
      fetchedAt,
      source: extension.provider,
      items: parseCryptoPrices(payload, extension),
    };
  }
  if (extension.type === "stocks") {
    const symbols = Array.isArray(extension.config?.symbols)
      ? extension.config.symbols.map(String)
      : [];
    const items = await Promise.all(
      symbols.map(async (symbol) => {
        try {
          const payload = await fetchStockJson(
            `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
              symbol,
            )}?range=1d&interval=1d`,
          );
          return parseStockQuote(payload, symbol);
        } catch (error) {
          return null;
        }
      }),
    );
    const available = items.filter(Boolean);
    if (!available.length) throw new Error("تعذّر تحميل أسعار هذه الإضافة");
    return {
      fetchedAt,
      source: extension.provider,
      items: available,
    };
  }
  throw new Error("نوع الإضافة غير مدعوم");
}
