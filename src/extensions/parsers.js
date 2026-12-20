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
      name: "",
      value: number(rates[code]),
      unit: code,
      change: null,
    }))
    .filter((item) => item.value !== null);
}

export function parseBinanceP2P(payload, extension) {
  const asset = String(extension?.config?.asset || "USDT").toUpperCase();
  const fiat = String(extension?.config?.fiat || "SDG").toUpperCase();
  const rows = Array.isArray(payload?.data)
    ? payload.data
    : Array.isArray(payload?.data?.items)
      ? payload.data.items
      : [];
  const prices = rows
    .map((item) => number(item?.adv?.price ?? item?.price))
    .filter((value) => value !== null && value > 0)
    .sort((left, right) => left - right);
  if (!prices.length) return [];
  const count = prices.length;
  const source = extension?.provider || "Binance P2P";
  const min = prices[0];
  const max = prices[count - 1];
  const average = prices.reduce((total, value) => total + value, 0) / count;
  return [
    {
      label: `${asset}/${fiat}`,
      name: `${source} · أفضل سعر (${count})`,
      value: min,
      unit: fiat,
      change: null,
    },
    {
      label: `${asset}/${fiat}`,
      name: `${source} · متوسط السوق`,
      value: average,
      unit: fiat,
      change: null,
    },
    {
      label: `${asset}/${fiat}`,
      name: `${source} · أعلى سعر`,
      value: max,
      unit: fiat,
      change: null,
    },
  ];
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

export function parseCoinPaprikaPrices(payload, extension) {
  const symbols = Array.isArray(extension?.config?.symbols)
    ? extension.config.symbols.map((item) => String(item).toUpperCase())
    : [];
  const labels = extension?.config?.labels || {};
  if (!Array.isArray(payload)) return [];
  const bySymbol = new Map(
    payload
      .filter((item) => item && item.symbol)
      .map((item) => [String(item.symbol).toUpperCase(), item]),
  );
  return symbols
    .map((symbol) => {
      const item = bySymbol.get(symbol);
      const quote = item?.quotes?.USD;
      return {
        label: String(labels[symbol] || symbol).toUpperCase(),
        name: item?.name || symbol,
        value: number(quote?.price),
        unit: "USD",
        change: number(quote?.percent_change_24h),
      };
    })
    .filter((item) => item.value !== null);
}

export function parseStockQuote(payload, symbol) {
  const meta = payload?.chart?.result?.[0]?.meta;
  if (!meta) return null;
  const value = number(meta.regularMarketPrice);
  if (value === null) return null;
  return {
    label: String(meta.symbol || symbol).toUpperCase(),
    name: String(meta.shortName || meta.symbol || symbol),
    value,
    unit: String(meta.currency || "").toUpperCase(),
    change: number(meta.regularMarketChangePercent),
  };
}

// TradingView uses exchange-prefixed tickers; the catalog keeps Yahoo-style
// symbols so existing installs and remote catalogs stay compatible.
const TV_SYMBOL_MAP = {
  AAPL: "NASDAQ:AAPL",
  MSFT: "NASDAQ:MSFT",
  NVDA: "NASDAQ:NVDA",
  GOOGL: "NASDAQ:GOOGL",
  AMZN: "NASDAQ:AMZN",
  META: "NASDAQ:META",
  TSLA: "NASDAQ:TSLA",
  JPM: "NYSE:JPM",
  BAC: "NYSE:BAC",
  GS: "NYSE:GS",
  MS: "NYSE:MS",
  WFC: "NYSE:WFC",
  C: "NYSE:C",
  SPY: "AMEX:SPY",
  QQQ: "NASDAQ:QQQ",
  VOO: "AMEX:VOO",
  IWM: "AMEX:IWM",
  DIA: "AMEX:DIA",
  "2222.SR": "TADAWUL:2222",
  "1120.SR": "TADAWUL:1120",
  "2010.SR": "TADAWUL:2010",
  "7010.SR": "TADAWUL:7010",
  "1150.SR": "TADAWUL:1150",
  "1180.SR": "TADAWUL:1180",
  "COMI.CA": "EGX:COMI",
  "HRHO.CA": "EGX:HRHO",
  "TMGH.CA": "EGX:TMGH",
  "ETEL.CA": "EGX:ETEL",
  "SWDY.CA": "EGX:SWDY",
  "QNBK.QA": "QSE:QNBK",
  "IQCD.QA": "QSE:IQCD",
  "ORDS.QA": "QSE:ORDS",
  "CBQK.QA": "QSE:CBQK",
  "RELIANCE.NS": "NSE:RELIANCE",
  "TCS.NS": "NSE:TCS",
  "HDFCBANK.NS": "NSE:HDFCBANK",
  "ICICIBANK.NS": "NSE:ICICIBANK",
  "ASIANPAINT.NS": "NSE:ASIANPAINT",
  "GC=F": "COMEX:GC1!",
  "SI=F": "COMEX:SI1!",
  "HG=F": "COMEX:HG1!",
  "PL=F": "NYMEX:PL1!",
  "PA=F": "NYMEX:PA1!",
  "CL=F": "NYMEX:CL1!",
  "BZ=F": "NYMEX:BZ1!",
  "NG=F": "NYMEX:NG1!",
  "RB=F": "NYMEX:RB1!",
  "HO=F": "NYMEX:HO1!",
  "^GSPC": "SP:SPX",
  "^DJI": "DJ:DJI",
  "^IXIC": "TVC:IXIC",
  "^FTSE": "TVC:UKX",
  "^GDAXI": "XETR:DAX",
  "^N225": "TVC:NI225",
  "^HSI": "TVC:HSI",
  "^TASI.SR": "TADAWUL:TASI",
  "^EGX30.CA": "EGX:EGX30",
  "^VIX": "TVC:VIX",
  "DX-Y.NYB": "TVC:DXY",
  "^TNX": "TVC:US10Y",
  "^TYX": "TVC:US30Y",
  "ZC=F": "CBOT:ZC1!",
  "ZW=F": "CBOT:ZW1!",
  "ZS=F": "CBOT:ZS1!",
  "KC=F": "ICEUS:KC1!",
  "SB=F": "ICEUS:SB1!",
  "CT=F": "ICEUS:CT1!",
  BABA: "NYSE:BABA",
  PDD: "NASDAQ:PDD",
  JD: "NASDAQ:JD",
  NIO: "NYSE:NIO",
  TSM: "NYSE:TSM",
  "THYAO.IS": "BIST:THYAO",
  "ASELS.IS": "BIST:ASELS",
  "KCHOL.IS": "BIST:KCHOL",
  "BIMAS.IS": "BIST:BIMAS",
  "EREGL.IS": "BIST:EREGL",
  "HSBA.L": "LSE:HSBA",
  "BP.L": "LSE:BP.",
  "SHEL.L": "LSE:SHEL",
  "AZN.L": "LSE:AZN",
  "ULVR.L": "LSE:ULVR",
  "7203.T": "TSE:7203",
  "6758.T": "TSE:6758",
  "9984.T": "TSE:9984",
  "8306.T": "TSE:8306",
  "6861.T": "TSE:6861",
  "SAP.DE": "XETR:SAP",
  "SIE.DE": "XETR:SIE",
  "ALV.DE": "XETR:ALV",
  "DTE.DE": "XETR:DTE",
  "BAS.DE": "XETR:BAS",
};

const TV_LABELS = {
  "^GSPC": "S&P 500",
  "^DJI": "Dow 30",
  "^IXIC": "Nasdaq",
  "^FTSE": "FTSE 100",
  "^GDAXI": "DAX",
  "^N225": "Nikkei 225",
  "^HSI": "Hang Seng",
  "^TASI.SR": "TASI",
  "^EGX30.CA": "EGX 30",
  "^VIX": "VIX",
  "DX-Y.NYB": "Dollar Index",
  "^TNX": "US 10Y",
  "^TYX": "US 30Y",
  "GC=F": "Gold",
  "SI=F": "Silver",
  "HG=F": "Copper",
  "PL=F": "Platinum",
  "PA=F": "Palladium",
  "CL=F": "Crude Oil",
  "BZ=F": "Brent",
  "NG=F": "Natural Gas",
  "RB=F": "Gasoline",
  "HO=F": "Heating Oil",
  "ZC=F": "Corn",
  "ZW=F": "Wheat",
  "ZS=F": "Soybeans",
  "KC=F": "Coffee",
  "SB=F": "Sugar",
  "CT=F": "Cotton",
};

export function tradingViewSymbol(symbol) {
  const raw = String(symbol || "").trim();
  if (!raw) return "";
  if (raw.includes(":")) return raw;
  return TV_SYMBOL_MAP[raw] || TV_SYMBOL_MAP[raw.toUpperCase()] || raw;
}

export function parseTradingViewQuotes(payload, extension) {
  const symbols = Array.isArray(extension?.config?.symbols)
    ? extension.config.symbols.map(String)
    : [];
  const labels = extension?.config?.labels || {};
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const byTicker = new Map(
    rows
      .filter((row) => row && row.s)
      .map((row) => [String(row.s).toUpperCase(), row]),
  );
  return symbols
    .map((symbol) => {
      const row = byTicker.get(tradingViewSymbol(symbol).toUpperCase());
      if (!row || !Array.isArray(row.d)) return null;
      const [name, close, change, currency, description] = row.d;
      return {
        symbol,
        label: String(
          labels[symbol] || TV_LABELS[symbol] || symbol,
        ).toUpperCase(),
        name: String(description || name || symbol),
        value: number(close),
        unit: currency ? String(currency).toUpperCase() : "",
        change: number(change),
      };
    })
    .filter((item) => item && item.value !== null);
}
