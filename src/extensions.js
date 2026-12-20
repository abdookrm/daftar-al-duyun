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
} from "./extensions-core.js";
import { isP2PCurrency } from "./currency-source.js";

export const CATALOG_URL =
  "https://raw.githubusercontent.com/abdookrm/daftar-al-duyun/main/extensions/catalog.json";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchJson = async (url, timeout = 12000, attempt = 0, retries = 2) => {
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
    if (response.status === 429 && attempt < retries) {
      await sleep(1500 * (attempt + 1));
      return fetchJson(url, timeout, attempt + 1, retries);
    }
    if (!response.ok) {
      if (response.status >= 500 && attempt < retries) {
        await sleep(1000 * (attempt + 1));
        return fetchJson(url, timeout, attempt + 1, retries);
      }
      const error = new Error(`HTTP ${response.status}`);
      error.retryable = false;
      throw error;
    }
    return await response.json();
  } catch (error) {
    if (error?.retryable === false || attempt >= retries) throw error;
    await sleep(1000 * (attempt + 1));
    return fetchJson(url, timeout, attempt + 1, retries);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

let cryptoQueue = Promise.resolve();
const fetchCryptoJson = (url) => {
  const request = cryptoQueue.then(() => fetchJson(url));
  cryptoQueue = request.catch(() => {}).then(() => sleep(1200));
  return request;
};

const fetchYahooJson = async (url) => {
  const candidates = [
    url,
    `https://proxy.cors.dev/${url}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
  ];
  let lastError = null;
  for (const candidate of candidates) {
    try {
      return await fetchJson(candidate, 8000, 0, 0);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("HTTP 0");
};

let stockQueue = Promise.resolve();
const fetchStockJson = (url) => {
  const request = stockQueue.then(() => fetchYahooJson(url));
  stockQueue = request.catch(() => {}).then(() => sleep(150));
  return request;
};

const postJson = async (url, body, timeout = 15000, attempt = 0) => {
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeout)
    : null;
  try {
    // TradingView's CORS preflight only allows Accept/Referer, so keep the
    // body as a simple text/plain request and let the server parse JSON.
    const response = await fetch(url, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: JSON.stringify(body),
      signal: controller?.signal,
    });
    if (response.status === 429 && attempt < 2) {
      await sleep(1500 * (attempt + 1));
      return postJson(url, body, timeout, attempt + 1);
    }
    if (!response.ok) {
      if (response.status >= 500 && attempt < 2) {
        await sleep(1000 * (attempt + 1));
        return postJson(url, body, timeout, attempt + 1);
      }
      const error = new Error(`HTTP ${response.status}`);
      error.retryable = false;
      throw error;
    }
    return await response.json();
  } catch (error) {
    if (error?.retryable === false || attempt >= 2) throw error;
    await sleep(1000 * (attempt + 1));
    return postJson(url, body, timeout, attempt + 1);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

let tradingViewQueue = Promise.resolve();
const fetchTradingViewJson = (tickers) => {
  const request = tradingViewQueue.then(() =>
    postJson("https://scanner.tradingview.com/global/scan", {
      symbols: { tickers, query: { types: [] } },
      columns: ["name", "close", "change", "currency", "description"],
    }),
  );
  tradingViewQueue = request.catch(() => {}).then(() => sleep(250));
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

const BINANCE_HOSTS = ["https://p2p.binance.com", "https://www.binance.com"];

const fetchWithTimeout = async (url, options = {}, timeout = 15000) => {
  const controller =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeout)
    : null;
  try {
    return await fetch(url, { ...options, signal: controller?.signal });
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const fetchBinanceLegacy = async (host, config, tradeType) => {
  const response = await fetchWithTimeout(
    `${host}/bapi/c2c/v2/friendly/c2c/adv/search`,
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
    },
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

const fetchBinanceAgent = async (host, config, tradeType) => {
  const params = new URLSearchParams({
    fiat: String(config.fiat || "SDG").toUpperCase(),
    asset: String(config.asset || "USDT").toUpperCase(),
    tradeType,
    limit: String(Math.max(1, Math.min(20, Number(config.rows) || 10))),
  });
  const response = await fetchWithTimeout(
    `${host}/bapi/c2c/v1/public/c2c/agent/ad-list?${params.toString()}`,
    { headers: { Accept: "application/json" } },
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  const items = payload?.data?.items;
  return Array.isArray(items) ? { ...payload, data: items } : payload;
};

const fetchBinanceP2P = async (config = {}) => {
  const requested = String(config.tradeType || "BUY").toUpperCase();
  const tradeTypes = requested === "SELL" ? ["SELL", "BUY"] : ["BUY", "SELL"];
  let lastError = null;
  for (const host of BINANCE_HOSTS) {
    for (const tradeType of tradeTypes) {
      for (const request of [fetchBinanceLegacy, fetchBinanceAgent]) {
        try {
          const payload = await request(host, config, tradeType);
          const rows = Array.isArray(payload?.data)
            ? payload.data
            : Array.isArray(payload?.data?.items)
              ? payload.data.items
              : [];
          if (rows.length) return payload;
        } catch (error) {
          lastError = error;
        }
      }
    }
  }
  if (lastError) throw lastError;
  return { data: [] };
};

export const parseP2PArmyPage = (html) => {
  const plain = String(html || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ");
  const match =
    /Binance P2P\s+([\d,]+(?:\.\d+)?)\s*\/\s*([\d,]+(?:\.\d+)?)/i.exec(plain);
  if (!match) return null;
  return {
    buy: Number(match[1].replace(/,/g, "")),
    sell: Number(match[2].replace(/,/g, "")),
  };
};

const fetchP2PArmyHtml = async (url) => {
  const response = await fetchWithTimeout(
    url,
    { headers: { Accept: "text/html" } },
    20000,
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
};

const fetchP2PArmy = async (config = {}) => {
  const fiat = String(config.fiat || "SDG").toUpperCase();
  const page = `https://p2p.army/en/p2p/fiats/${encodeURIComponent(fiat)}`;
  // P2P Army does not send CORS headers, so the web build needs a GET proxy.
  const urls = [
    page,
    `https://proxy.cors.dev/${page}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(page)}`,
  ];
  let lastError = null;
  for (const url of urls) {
    try {
      const parsed = parseP2PArmyPage(await fetchP2PArmyHtml(url));
      if (parsed) {
        return {
          data: [
            { adv: { price: String(parsed.buy) } },
            { adv: { price: String(parsed.sell) } },
          ],
        };
      }
      lastError = new Error("P2P Army data unavailable");
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("P2P Army data unavailable");
};

const p2pFiats = (config = {}) => {
  const values = [config.base, config.quote, config.fiat]
    .map((value) => String(value || "").toUpperCase())
    .filter((value) => value && value !== "USDT" && isP2PCurrency(value));
  return [...new Set(values)];
};

const p2pAverageValue = (items) => {
  const list = Array.isArray(items) ? items : [];
  const average =
    list.find((item) => /متوسط|average/i.test(String(item?.name || ""))) ||
    list[Math.min(1, list.length - 1)];
  const value = Number(average?.value);
  return Number.isFinite(value) && value > 0 ? value : null;
};

const fetchParallelFiat = async (extension, fiat) => {
  const config = { ...extension.config, fiat };
  const payload =
    config.source === "p2p-army"
      ? await fetchP2PArmy(config)
      : await fetchBinanceP2P(config);
  return {
    fiat,
    items: parseBinanceP2P(payload, { ...extension, config }),
  };
};

const withStockSource = (item) =>
  item?.type === "stocks"
    ? {
        ...item,
        provider: "TradingView",
        license: "Public endpoint / unofficial",
        homepage: "https://www.tradingview.com",
        description:
          "Daily quotes from TradingView, with Yahoo Finance as a fallback. Unofficial and may be rate-limited.",
        descriptionAr:
          "أسعار يومية من TradingView مع Yahoo Finance كبديل احتياطي. غير رسمية وقد تتأثر بحدود الطلبات.",
        config: { ...(item.config || {}), source: "tradingview" },
      }
    : item;

export async function fetchExtensionCatalog() {
  const fallback = DEFAULT_CATALOG.map(withStockSource);
  try {
    const remote = normalizeCatalog(await fetchJson(CATALOG_URL)).map(
      withStockSource,
    );
    if (!remote.length) return fallback;
    const ids = new Set(remote.map((item) => item.id));
    return [...remote, ...fallback.filter((item) => !ids.has(item.id))];
  } catch (error) {
    return fallback;
  }
}

export async function fetchExtensionData(extension) {
  const fetchedAt = new Date().toISOString();
  if (extension.type === "currency") {
    if (
      extension.config?.source === "binance-p2p" ||
      extension.config?.source === "p2p-army"
    ) {
      const fiats = p2pFiats(extension.config);
      const requested = fiats.length ? fiats : ["USD"];
      const settled = await Promise.allSettled(
        requested.map((fiat) => fetchParallelFiat(extension, fiat)),
      );
      const legs = settled
        .filter((result) => result.status === "fulfilled")
        .map((result) => result.value)
        .filter((leg) => leg.items.length);
      if (!legs.length) {
        const failed = settled.find((result) => result.status === "rejected");
        throw failed?.reason || new Error("P2P data unavailable");
      }
      const rates = { USDT: 1 };
      for (const leg of legs) {
        const average = p2pAverageValue(leg.items);
        if (average) rates[leg.fiat] = average;
      }
      return {
        fetchedAt,
        source: extension.provider,
        base: "USDT",
        fiat: requested[0],
        fiats: requested,
        rates,
        items: legs.flatMap((leg) => leg.items),
      };
    }
    const base = String(extension.config?.base || "USD").toUpperCase();
    const payload = await fetchJson(
      `https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`,
    );
    const items = parseCurrencyRates(payload, extension);
    if (!items.length) throw new Error("تعذّر تحميل أسعار هذه الإضافة");
    return {
      fetchedAt,
      source: extension.provider,
      base,
      quote: String(extension.config?.quote || "").toUpperCase(),
      items,
    };
  }
  if (extension.type === "crypto") {
    if (extension.config?.source === "coinpaprika") {
      const payload = await fetchPaprika();
      const items = parseCoinPaprikaPrices(payload, extension);
      if (!items.length) throw new Error("تعذّر تحميل أسعار هذه الإضافة");
      return {
        fetchedAt,
        source: extension.provider,
        items,
      };
    }
    const ids = (extension.config?.ids || []).map(String).join(",");
    const vs = String(extension.config?.vs || "usd").toLowerCase();
    const payload = await fetchCryptoJson(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(
        ids,
      )}&vs_currencies=${encodeURIComponent(vs)}&include_24hr_change=true`,
    );
    const items = parseCryptoPrices(payload, extension);
    if (!items.length) throw new Error("تعذّر تحميل أسعار هذه الإضافة");
    return {
      fetchedAt,
      source: extension.provider,
      items,
    };
  }
  if (extension.type === "stocks") {
    const symbols = Array.isArray(extension.config?.symbols)
      ? extension.config.symbols.map(String)
      : [];
    const source = ["tradingview", "yahoo"].includes(extension.config?.source)
      ? extension.config.source
      : "auto";
    if (source !== "yahoo") {
      try {
        const tickers = symbols.map(tradingViewSymbol).filter(Boolean);
        const payload = await fetchTradingViewJson(tickers);
        const items = parseTradingViewQuotes(payload, extension);
        if (items.length)
          return {
            fetchedAt,
            source: "TradingView",
            items,
          };
      } catch (error) {}
    }
    if (source === "tradingview")
      throw new Error("تعذّر تحميل أسعار هذه الإضافة");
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
      source: "Yahoo Finance",
      items: available,
    };
  }
  throw new Error("نوع الإضافة غير مدعوم");
}
