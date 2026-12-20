import crypto from "./catalog/crypto.js";
import stocksUs from "./catalog/stocks-us.js";
import stocksMena from "./catalog/stocks-mena.js";
import stocksAsia from "./catalog/stocks-asia.js";
import stocksEurope from "./catalog/stocks-europe.js";
import markets from "./catalog/markets.js";

const fromItems = (items) =>
  Object.fromEntries(
    items.map((item) => [
      item.id,
      {
        key: item.id,
        name: item.name,
        nameAr: item.nameAr,
        symbols: [...(item.config?.symbols || [])],
        labels: item.config?.labels || {},
        ids: [...(item.config?.ids || [])],
      },
    ]),
  );

const CRYPTO_COINGECKO_IDS = {
  "crypto-major": [
    "bitcoin",
    "ethereum",
    "tether",
    "binancecoin",
    "solana",
    "ripple",
    "cardano",
    "dogecoin",
    "tron",
    "chainlink",
  ],
  "crypto-layer1": [
    "ethereum",
    "solana",
    "cardano",
    "avalanche-2",
    "polkadot",
    "near",
    "aptos",
    "sui",
    "stellar",
    "cosmos",
  ],
  "crypto-defi": [
    "uniswap",
    "aave",
    "chainlink",
    "maker",
    "curve-dao-token",
    "lido-dao",
  ],
  "crypto-meme": ["dogecoin", "shiba-inu", "pepe", "dogwifcoin", "bonk"],
};

export const CRYPTO_GROUPS = fromItems(crypto);
for (const [id, ids] of Object.entries(CRYPTO_COINGECKO_IDS)) {
  if (CRYPTO_GROUPS[id]) CRYPTO_GROUPS[id].ids = ids;
}

export const STOCK_GROUPS = fromItems([
  ...stocksUs,
  ...stocksMena,
  ...stocksAsia,
  ...stocksEurope,
]);

export const INDEX_GROUPS = {
  ...fromItems(markets.filter((item) => item.category === "indices")),
  "indices-financial": {
    key: "indices-financial",
    name: "Financial indicators",
    nameAr: "المؤشرات المالية",
    symbols: ["^VIX", "DX-Y.NYB", "^TNX", "^TYX"],
    labels: {},
    ids: [],
  },
};

export const COMMODITY_GROUPS = fromItems(
  markets.filter((item) => item.category === "commodities"),
);

export const DEFAULT_GROUPS = {
  "crypto-markets": "crypto-major",
  "stock-markets": "stocks-us-tech",
  "market-indices": "indices-global",
  "commodity-markets": "commodities-metals",
};

export const LEGACY_MARKET_IDS = {
  ...Object.fromEntries(
    Object.keys(CRYPTO_GROUPS).map((id) => [id, "crypto-markets"]),
  ),
  ...Object.fromEntries(
    Object.keys(STOCK_GROUPS).map((id) => [id, "stock-markets"]),
  ),
  ...Object.fromEntries(
    Object.keys(INDEX_GROUPS).map((id) => [id, "market-indices"]),
  ),
  ...Object.fromEntries(
    Object.keys(COMMODITY_GROUPS).map((id) => [id, "commodity-markets"]),
  ),
};

export const groupOptions = (groups) =>
  Object.values(groups).map((group) => [group.key, group.name, group.nameAr]);
