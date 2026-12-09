export const EXTENSION_TYPES = ["currency", "crypto", "stocks"];

export const DEFAULT_CATALOG = [
  {
    "id": "currency-usd",
    "type": "currency",
    "category": "currency",
    "version": "1.0.0",
    "name": "US dollar rates",
    "nameAr": "أسعار الدولار",
    "description": "Daily reference rates for the US dollar against major and regional currencies. No key required.",
    "descriptionAr": "أسعار مرجعية يومية للدولار الأمريكي مقابل العملات الرئيسية والإقليمية، دون الحاجة إلى مفتاح.",
    "provider": "ExchangeRate-API",
    "license": "Free / open data",
    "homepage": "https://www.exchangerate-api.com/docs/free",
    "config": {
      "base": "USD",
      "symbols": [
        "SDG",
        "SAR",
        "AED",
        "EGP",
        "EUR",
        "GBP",
        "TRY",
        "QAR",
        "KWD",
        "JOD"
      ]
    }
  },
  {
    "id": "currency-sdg",
    "type": "currency",
    "category": "currency",
    "version": "1.0.0",
    "name": "Sudanese pound rates",
    "nameAr": "أسعار الجنيه السوداني",
    "description": "Daily reference rates for the Sudanese pound against major currencies. No key required.",
    "descriptionAr": "أسعار مرجعية يومية للجنيه السوداني مقابل العملات الرئيسية، دون الحاجة إلى مفتاح.",
    "provider": "ExchangeRate-API",
    "license": "Free / open data",
    "homepage": "https://www.exchangerate-api.com/docs/free",
    "config": {
      "base": "SDG",
      "symbols": [
        "USD",
        "SAR",
        "AED",
        "EGP",
        "EUR",
        "GBP",
        "TRY",
        "QAR",
        "KWD",
        "JOD"
      ]
    }
  },
  {
    "id": "currency-eur",
    "type": "currency",
    "category": "currency",
    "version": "1.0.0",
    "name": "Euro rates",
    "nameAr": "أسعار اليورو",
    "description": "Daily reference rates for the euro against major and regional currencies. No key required.",
    "descriptionAr": "أسعار مرجعية يومية لليورو مقابل العملات الرئيسية والإقليمية، دون الحاجة إلى مفتاح.",
    "provider": "ExchangeRate-API",
    "license": "Free / open data",
    "homepage": "https://www.exchangerate-api.com/docs/free",
    "config": {
      "base": "EUR",
      "symbols": [
        "USD",
        "GBP",
        "TRY",
        "EGP",
        "SAR",
        "AED",
        "SDG",
        "QAR"
      ]
    }
  },
  {
    "id": "currency-usdt-sdg-p2p",
    "type": "currency",
    "category": "currency",
    "version": "1.0.0",
    "name": "USDT parallel-market price (Sudan)",
    "nameAr": "سعر USDT في السوق الموازي (السودان)",
    "description": "Peer-to-peer USDT prices against the Sudanese pound from Binance P2P. Informational only; availability and rates vary by advertiser.",
    "descriptionAr": "أسعار USDT مقابل الجنيه السوداني من عروض Binance P2P. للاطلاع فقط، وقد تختلف الأسعار والتوفر حسب المعلن.",
    "provider": "Binance P2P",
    "license": "Public endpoint / unofficial",
    "homepage": "https://p2p.binance.com",
    "config": {
      "source": "binance-p2p",
      "asset": "USDT",
      "fiat": "SDG",
      "tradeType": "BUY",
      "rows": 10
    }
  },
  {
    "id": "currency-usdt-sdg-p2p-army",
    "type": "currency",
    "category": "currency",
    "version": "1.0.0",
    "name": "USDT parallel-market price (P2P Army)",
    "nameAr": "سعر USDT في السوق الموازي (P2P Army)",
    "description": "A third-party view of Binance P2P USDT/SDG prices. Useful when Binance blocks the direct endpoint. Informational only.",
    "descriptionAr": "قراءة طرف ثالث لأسعار USDT/SDG من Binance P2P. مفيدة عندما يحجب Binance الاتصال المباشر. للاطلاع فقط.",
    "provider": "P2P Army",
    "license": "Public page / unofficial",
    "homepage": "https://p2p.army/en/p2p/fiats/SDG",
    "config": {
      "source": "p2p-army",
      "asset": "USDT",
      "fiat": "SDG",
      "tradeType": "BUY"
    }
  },
  {
    "id": "currency-usdt-egp-p2p",
    "type": "currency",
    "category": "currency",
    "version": "1.0.0",
    "name": "USDT parallel-market price (Egypt)",
    "nameAr": "سعر USDT في السوق الموازي (مصر)",
    "description": "Peer-to-peer USDT prices against the Egyptian pound from Binance P2P. Informational only.",
    "descriptionAr": "أسعار USDT مقابل الجنيه المصري من عروض Binance P2P. للاطلاع فقط.",
    "provider": "Binance P2P",
    "license": "Public endpoint / unofficial",
    "homepage": "https://p2p.binance.com",
    "config": {
      "source": "binance-p2p",
      "asset": "USDT",
      "fiat": "EGP",
      "tradeType": "BUY",
      "rows": 10
    }
  },
  {
    "id": "currency-usdt-sar-p2p",
    "type": "currency",
    "category": "currency",
    "version": "1.0.0",
    "name": "USDT parallel-market price (Saudi Arabia)",
    "nameAr": "سعر USDT في السوق الموازي (السعودية)",
    "description": "Peer-to-peer USDT prices against the Saudi riyal from Binance P2P. Informational only.",
    "descriptionAr": "أسعار USDT مقابل الريال السعودي من عروض Binance P2P. للاطلاع فقط.",
    "provider": "Binance P2P",
    "license": "Public endpoint / unofficial",
    "homepage": "https://p2p.binance.com",
    "config": {
      "source": "binance-p2p",
      "asset": "USDT",
      "fiat": "SAR",
      "tradeType": "BUY",
      "rows": 10
    }
  },
  {
    "id": "crypto-major",
    "type": "crypto",
    "category": "crypto",
    "version": "1.0.0",
    "name": "Major cryptocurrencies",
    "nameAr": "أكبر العملات المشفرة",
    "description": "Spot prices and 24-hour change for the largest cryptocurrencies from CoinPaprika. No key required.",
    "descriptionAr": "أسعار فورية وتغير 24 ساعة لأكبر العملات المشفرة من CoinPaprika، دون مفتاح.",
    "provider": "CoinPaprika",
    "license": "Free API / no key",
    "homepage": "https://coinpaprika.com/api/",
    "config": {
      "source": "coinpaprika",
      "symbols": ["BTC", "ETH", "USDT", "BNB", "SOL", "XRP", "ADA", "DOGE", "TRX", "LINK"],
      "labels": {
        "BTC": "BTC",
        "ETH": "ETH",
        "USDT": "USDT",
        "BNB": "BNB",
        "SOL": "SOL",
        "XRP": "XRP",
        "ADA": "ADA",
        "DOGE": "DOGE",
        "TRX": "TRX",
        "LINK": "LINK"
      }
    }
  },
  {
    "id": "crypto-layer1",
    "type": "crypto",
    "category": "crypto",
    "version": "1.0.0",
    "name": "Layer-1 networks",
    "nameAr": "شبكات الطبقة الأولى",
    "description": "Spot prices for leading smart-contract and payment networks from CoinPaprika. No key required.",
    "descriptionAr": "أسعار فورية لأبرز شبكات العقود الذكية والمدفوعات من CoinPaprika، دون مفتاح.",
    "provider": "CoinPaprika",
    "license": "Free API / no key",
    "homepage": "https://coinpaprika.com/api/",
    "config": {
      "source": "coinpaprika",
      "symbols": ["ETH", "SOL", "ADA", "AVAX", "DOT", "NEAR", "APT", "SUI", "XLM", "ATOM"],
      "labels": {
        "ETH": "ETH",
        "SOL": "SOL",
        "ADA": "ADA",
        "AVAX": "AVAX",
        "DOT": "DOT",
        "NEAR": "NEAR",
        "APT": "APT",
        "SUI": "SUI",
        "XLM": "XLM",
        "ATOM": "ATOM"
      }
    }
  },
  {
    "id": "crypto-defi",
    "type": "crypto",
    "category": "crypto",
    "version": "1.0.0",
    "name": "DeFi tokens",
    "nameAr": "رموز التمويل اللامركزي",
    "description": "Spot prices for widely used decentralized-finance tokens from CoinPaprika. No key required.",
    "descriptionAr": "أسعار فورية لرموز التمويل اللامركزي الشائعة من CoinPaprika، دون مفتاح.",
    "provider": "CoinPaprika",
    "license": "Free API / no key",
    "homepage": "https://coinpaprika.com/api/",
    "config": {
      "source": "coinpaprika",
      "symbols": ["UNI", "AAVE", "LINK", "MKR", "CRV", "LDO"],
      "labels": {
        "UNI": "UNI",
        "AAVE": "AAVE",
        "LINK": "LINK",
        "MKR": "MKR",
        "CRV": "CRV",
        "LDO": "LDO"
      }
    }
  },
  {
    "id": "crypto-meme",
    "type": "crypto",
    "category": "crypto",
    "version": "1.0.0",
    "name": "Meme coins",
    "nameAr": "العملات الميمية",
    "description": "Spot prices for popular community tokens from CoinPaprika. High volatility; informational only.",
    "descriptionAr": "أسعار فورية لرموز المجتمع الشائعة من CoinPaprika. عالية التقلب وللاطلاع فقط.",
    "provider": "CoinPaprika",
    "license": "Free API / no key",
    "homepage": "https://coinpaprika.com/api/",
    "config": {
      "source": "coinpaprika",
      "symbols": ["DOGE", "SHIB", "PEPE", "WIF", "BONK"],
      "labels": {
        "DOGE": "DOGE",
        "SHIB": "SHIB",
        "PEPE": "PEPE",
        "WIF": "WIF",
        "BONK": "BONK"
      }
    }
  },
  {
    "id": "stocks-us-tech",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "US technology stocks",
    "nameAr": "أسهم التكنولوجيا الأمريكية",
    "description": "Daily quotes for major US technology companies from TradingView. Unofficial and may be rate-limited.",
    "descriptionAr": "أسعار يومية لأكبر شركات التكنولوجيا الأمريكية من TradingView. غير رسمية وقد تتأثر بحدود الطلبات.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "AAPL",
        "MSFT",
        "NVDA",
        "GOOGL",
        "AMZN",
        "META",
        "TSLA"
      ]
    }
  },
  {
    "id": "stocks-us-banks",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "US banks",
    "nameAr": "البنوك الأمريكية",
    "description": "Daily quotes for major US banks. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأكبر البنوك الأمريكية عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "JPM",
        "BAC",
        "GS",
        "MS",
        "WFC",
        "C"
      ]
    }
  },
  {
    "id": "stocks-etf",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "US index ETFs",
    "nameAr": "صناديق المؤشرات الأمريكية",
    "description": "Daily quotes for widely followed US index ETFs. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لصناديق المؤشرات الأمريكية الأكثر متابعة عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "SPY",
        "QQQ",
        "VOO",
        "IWM",
        "DIA"
      ]
    }
  },
  {
    "id": "stocks-saudi",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "Saudi stocks",
    "nameAr": "الأسهم السعودية",
    "description": "Daily quotes for leading Saudi Tadawul companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز شركات السوق السعودية تداول عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "2222.SR",
        "1120.SR",
        "2010.SR",
        "7010.SR",
        "1150.SR",
        "1180.SR"
      ]
    }
  },
  {
    "id": "stocks-egypt",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "Egyptian stocks",
    "nameAr": "الأسهم المصرية",
    "description": "Daily quotes for leading Egyptian Exchange companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز شركات البورصة المصرية عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "COMI.CA",
        "HRHO.CA",
        "TMGH.CA",
        "ETEL.CA",
        "SWDY.CA"
      ]
    }
  },
  {
    "id": "stocks-qatar",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "Qatari stocks",
    "nameAr": "الأسهم القطرية",
    "description": "Daily quotes for leading Qatar Stock Exchange companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز شركات بورصة قطر عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "QNBK.QA",
        "IQCD.QA",
        "ORDS.QA",
        "CBQK.QA"
      ]
    }
  },
  {
    "id": "stocks-india",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "Indian stocks",
    "nameAr": "الأسهم الهندية",
    "description": "Daily quotes for leading Indian companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز الشركات الهندية عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "RELIANCE.NS",
        "TCS.NS",
        "HDFCBANK.NS",
        "ICICIBANK.NS",
        "ASIANPAINT.NS"
      ]
    }
  },
  {
    "id": "commodities-metals",
    "type": "stocks",
    "category": "commodities",
    "version": "1.0.0",
    "name": "Precious and industrial metals",
    "nameAr": "المعادن النفيسة والصناعية",
    "description": "Futures quotes for gold, silver, copper, platinum, and palladium. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار العقود الآجلة للذهب والفضة والنحاس والبلاتين والبلاديوم عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "GC=F",
        "SI=F",
        "HG=F",
        "PL=F",
        "PA=F"
      ]
    }
  },
  {
    "id": "commodities-energy",
    "type": "stocks",
    "category": "commodities",
    "version": "1.0.0",
    "name": "Energy commodities",
    "nameAr": "سلع الطاقة",
    "description": "Futures quotes for crude oil, Brent, natural gas, gasoline, and heating oil. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار العقود الآجلة للنفط الخام وبرنت والغاز الطبيعي والبنزين وزيت التدفئة عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "CL=F",
        "BZ=F",
        "NG=F",
        "RB=F",
        "HO=F"
      ]
    }
  },
  {
    "id": "indices-global",
    "type": "stocks",
    "category": "indices",
    "version": "1.0.0",
    "name": "Global market indices",
    "nameAr": "مؤشرات الأسواق العالمية",
    "description": "Daily levels for major global indices. Unofficial TradingView endpoint.",
    "descriptionAr": "مستويات يومية لأهم المؤشرات العالمية عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "^GSPC",
        "^DJI",
        "^IXIC",
        "^FTSE",
        "^GDAXI",
        "^N225",
        "^HSI"
      ]
    }
  },
  {
    "id": "indices-arab",
    "type": "stocks",
    "category": "indices",
    "version": "1.0.0",
    "name": "Arab market indices",
    "nameAr": "مؤشرات الأسواق العربية",
    "description": "Daily levels for leading Arab market indices. Unofficial TradingView endpoint.",
    "descriptionAr": "مستويات يومية لأهم مؤشرات الأسواق العربية عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "^TASI.SR",
        "^EGX30.CA"
      ]
    }
  },
  {
    "id": "commodities-agriculture",
    "type": "stocks",
    "category": "commodities",
    "version": "1.0.0",
    "name": "Agricultural commodities",
    "nameAr": "السلع الزراعية",
    "description": "Futures quotes for corn, wheat, soybeans, coffee, sugar, and cotton. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار العقود الآجلة للذرة والقمح وفول الصويا والقهوة والسكر والقطن عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "ZC=F",
        "ZW=F",
        "ZS=F",
        "KC=F",
        "SB=F",
        "CT=F"
      ]
    }
  },
  {
    "id": "stocks-china",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "Chinese stocks",
    "nameAr": "الأسهم الصينية",
    "description": "Daily quotes for major Chinese companies listed in the US. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز الشركات الصينية المدرجة في الولايات المتحدة عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "BABA",
        "PDD",
        "JD",
        "NIO",
        "TSM"
      ]
    }
  },
  {
    "id": "stocks-turkey",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "Turkish stocks",
    "nameAr": "الأسهم التركية",
    "description": "Daily quotes for leading Borsa Istanbul companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز شركات بورصة إسطنبول عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "THYAO.IS",
        "ASELS.IS",
        "KCHOL.IS",
        "BIMAS.IS",
        "EREGL.IS"
      ]
    }
  },
  {
    "id": "stocks-uk",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "UK stocks",
    "nameAr": "الأسهم البريطانية",
    "description": "Daily quotes for leading London Stock Exchange companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز شركات بورصة لندن عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "HSBA.L",
        "BP.L",
        "SHEL.L",
        "AZN.L",
        "ULVR.L"
      ]
    }
  },
  {
    "id": "stocks-japan",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "Japanese stocks",
    "nameAr": "الأسهم اليابانية",
    "description": "Daily quotes for leading Tokyo Stock Exchange companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز شركات بورصة طوكيو عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "7203.T",
        "6758.T",
        "9984.T",
        "8306.T",
        "6861.T"
      ]
    }
  },
  {
    "id": "stocks-germany",
    "type": "stocks",
    "category": "stocks",
    "version": "1.0.0",
    "name": "German stocks",
    "nameAr": "الأسهم الألمانية",
    "description": "Daily quotes for leading Frankfurt Stock Exchange companies. Unofficial TradingView endpoint.",
    "descriptionAr": "أسعار يومية لأبرز شركات بورصة فرانكفورت عبر واجهة TradingView غير الرسمية.",
    "provider": "TradingView",
    "license": "Public endpoint / unofficial",
    "homepage": "https://www.tradingview.com",
    "config": {
      "symbols": [
        "SAP.DE",
        "SIE.DE",
        "ALV.DE",
        "DTE.DE",
        "BAS.DE"
      ]
    }
  }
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
    category: clean(raw.category, type),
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
  return {
    label: String(meta.symbol || symbol).toUpperCase(),
    name: String(meta.shortName || meta.symbol || symbol),
    value: number(meta.regularMarketPrice),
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
