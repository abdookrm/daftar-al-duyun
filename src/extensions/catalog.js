export const EXTENSION_TYPES = ["currency", "crypto", "stocks"];

import currency from "./catalog/currency.js";
import crypto from "./catalog/crypto.js";
import stocks_us from "./catalog/stocks-us.js";
import stocks_mena from "./catalog/stocks-mena.js";
import stocks_asia from "./catalog/stocks-asia.js";
import stocks_europe from "./catalog/stocks-europe.js";
import markets from "./catalog/markets.js";

export const DEFAULT_CATALOG = [
  ...currency,
  ...crypto,
  ...stocks_us,
  ...stocks_mena,
  ...stocks_asia,
  ...stocks_europe,
  ...markets,
];
