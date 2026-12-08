import {
  DEFAULT_CATALOG,
  normalizeCatalog,
  parseCryptoPrices,
  parseCurrencyRates,
  parseStockQuote,
} from "./extensions-core.js";

export const CATALOG_URL =
  "https://raw.githubusercontent.com/abdookrm/daftar-al-duyun/main/extensions/catalog.json";

const fetchJson = async (url, timeout = 12000) => {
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
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export async function fetchExtensionCatalog() {
  try {
    const catalog = normalizeCatalog(await fetchJson(CATALOG_URL));
    return catalog.length ? catalog : DEFAULT_CATALOG;
  } catch (error) {
    return DEFAULT_CATALOG;
  }
}

export async function fetchExtensionData(extension) {
  const fetchedAt = new Date().toISOString();
  if (extension.type === "currency") {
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
    const ids = (extension.config?.ids || []).map(String).join(",");
    const vs = String(extension.config?.vs || "usd").toLowerCase();
    const payload = await fetchJson(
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
        const payload = await fetchJson(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
            symbol,
          )}?range=1d&interval=1d`,
        );
        return parseStockQuote(payload, symbol);
      }),
    );
    return {
      fetchedAt,
      source: extension.provider,
      items: items.filter(Boolean),
    };
  }
  throw new Error("نوع الإضافة غير مدعوم");
}
