export default [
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
];
