export default [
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
];
