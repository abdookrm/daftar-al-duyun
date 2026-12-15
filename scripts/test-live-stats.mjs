import assert from "node:assert/strict";
import {
  CURRENCY_CODES,
  CURRENCY_DATA,
  DEFAULT_SECONDARY_ORDER,
  countryName,
  currencyLabel,
  currencyOptions,
  normalizeCurrencyCode,
  secondaryCurrencyOf,
} from "../src/currencies.js";
import {
  buildParallelRate,
  convertAtParallel,
  customerShare,
  formatParallelAmount,
  formatParallelRate,
  liveStatsSettings,
  mergeP2PResults,
  parallelAllEnabled,
  parallelHomeEnabled,
  parallelTotalsEnabled,
  subAccountShares,
} from "../src/live-stats-core.js";

assert.equal(CURRENCY_DATA.length, 160);
assert.equal(new Set(CURRENCY_CODES).size, CURRENCY_CODES.length);
assert.ok(
  CURRENCY_DATA.every(
    (currency) =>
      currency.code &&
      (currency.multi || currency.countryCode) &&
      currency.nameAr &&
      currency.nameEn &&
      currency.countryAr &&
      currency.countryEn,
  ),
);

assert.equal(normalizeCurrencyCode("usd"), "USD");
assert.equal(normalizeCurrencyCode("not-a-code"), "SDG");
assert.equal(normalizeCurrencyCode("", "EUR"), "EUR");
assert.ok(CURRENCY_CODES.includes("SSP"));
assert.ok(currencyOptions("ar").length > 100);
assert.ok(currencyOptions("en").every(([value, label]) => value && label));
assert.ok(
  currencyOptions("ar", { exclude: ["SDG"] }).every(
    ([value]) => value !== "SDG",
  ),
);
assert.ok(currencyLabel("SDG", "ar").includes("جنيه"));
assert.ok(countryName("SDG", "ar").includes("السودان"));

const state = {
  settings: {
    currency: "SDG",
    liveStats: { enabled: true, showParallelTotals: true },
  },
};
assert.deepEqual(liveStatsSettings(state), {
  enabled: true,
  secondaryCurrency: "USD",
  showParallelTotals: true,
  parallelScope: "all",
});
assert.equal(secondaryCurrencyOf(state), "USD");
assert.ok(DEFAULT_SECONDARY_ORDER.includes("USD"));
assert.equal(parallelTotalsEnabled(liveStatsSettings(state)), true);
assert.equal(parallelHomeEnabled(liveStatsSettings(state)), true);
assert.equal(parallelAllEnabled(liveStatsSettings(state)), true);
assert.equal(
  parallelTotalsEnabled(
    liveStatsSettings({
      settings: {
        currency: "SDG",
        liveStats: { enabled: false, showParallelTotals: true },
      },
    }),
  ),
  true,
);
assert.equal(
  parallelHomeEnabled(
    liveStatsSettings({
      settings: {
        currency: "SDG",
        liveStats: { enabled: true, parallelScope: "home" },
      },
    }),
  ),
  true,
);
assert.equal(
  parallelAllEnabled(
    liveStatsSettings({
      settings: {
        currency: "SDG",
        liveStats: { enabled: true, parallelScope: "home" },
      },
    }),
  ),
  false,
);
assert.equal(
  parallelTotalsEnabled(
    liveStatsSettings({
      settings: {
        currency: "SDG",
        liveStats: { enabled: true, showParallelTotals: false },
      },
    }),
  ),
  false,
);

const share = customerShare({ val: 30, to: 30, by: 0 }, { to: 100, by: 50 });
assert.equal(share.side, "to");
assert.equal(share.ratio, 0.3);
assert.equal(share.pct, 30);

const shares = subAccountShares(
  [
    { id: 1, to: 30 },
    { id: 2, to: 10 },
  ],
  (debt) => debt.to,
);
assert.equal(shares.total, 40);
assert.equal(shares.byId["1"].pct, 75);
assert.equal(shares.byId["2"].pct, 25);

const mainResult = {
  items: [
    { name: "متوسط السعر", value: "1200" },
    { name: "أفضل سعر", value: "1210" },
  ],
};
const secondaryResult = {
  items: [
    { name: "متوسط السعر", value: "1300" },
    { name: "أفضل سعر", value: "1310" },
  ],
};
const mergedResult = mergeP2PResults([
  { source: "Binance P2P", ...mainResult },
  { source: "P2P Army", ...secondaryResult },
]);
assert.ok(mergedResult);
assert.equal(mergedResult.items[0].value, 1250);
assert.ok(mergedResult.source.includes("Binance P2P"));
assert.ok(mergedResult.source.includes("P2P Army"));
assert.equal(mergeP2PResults([mainResult, { items: [] }]).items[0].value, 1200);
assert.equal(mergeP2PResults([]), null);
const rate = buildParallelRate({
  mainResult,
  secondaryResult,
  mainCurrency: "SDG",
  secondaryCurrency: "EUR",
});
assert.ok(rate);
assert.equal(rate.secondaryPerMain, 1300 / 1200);
assert.equal(convertAtParallel(1200, rate), 1300);
assert.ok(formatParallelAmount(1200, rate).includes("EUR"));
assert.ok(formatParallelRate(rate).includes("SDG"));
assert.equal(formatParallelAmount(1200, null), "");
assert.equal(formatParallelAmount(1200, { secondaryPerMain: "bad" }), "");
assert.equal(formatParallelRate(null), "");
assert.equal(formatParallelRate({ secondaryPerMain: 0 }), "");
assert.equal(
  formatParallelRate({
    mainCurrency: "SDG",
    secondaryCurrency: "USD",
    secondaryPerMain: Number.NaN,
  }),
  "",
);

assert.equal(
  buildParallelRate({
    mainResult,
    secondaryResult: mainResult,
    mainCurrency: "USD",
    secondaryCurrency: "SDG",
  }).secondaryPerMain,
  1200,
);
assert.equal(
  buildParallelRate({
    mainResult,
    secondaryResult,
    mainCurrency: "SDG",
    secondaryCurrency: "SDG",
  }),
  null,
);

console.log(
  "ok - world currencies, live shares, and parallel-market conversion",
);
