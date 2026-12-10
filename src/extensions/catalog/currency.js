export default [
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
];
