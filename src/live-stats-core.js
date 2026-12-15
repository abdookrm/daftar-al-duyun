import { normalizeCurrencyCode, secondaryCurrencyOf } from "./currencies.js";

export const PARALLEL_SCOPES = ["off", "home", "all"];

export function parallelScopeOf(liveStats) {
  const raw = liveStats?.parallelScope;
  if (PARALLEL_SCOPES.includes(raw)) return raw;
  return liveStats?.showParallelTotals === true ? "all" : "off";
}

export function liveStatsSettings(state) {
  const raw = state?.settings?.liveStats;
  const parallelScope = parallelScopeOf(raw);
  return {
    enabled: raw?.enabled === true,
    secondaryCurrency: secondaryCurrencyOf(state),
    showParallelTotals: parallelScope !== "off",
    parallelScope,
  };
}

export const parallelTotalsEnabled = (liveStats) =>
  parallelScopeOf(liveStats) !== "off";

export const parallelHomeEnabled = (liveStats) =>
  ["home", "all"].includes(parallelScopeOf(liveStats));

export const parallelAllEnabled = (liveStats) =>
  parallelScopeOf(liveStats) === "all";

export function customerShare(row, totals) {
  const toSide = (Number(row?.val) || 0) >= 0;
  const amount = Math.max(0, Number(toSide ? row?.to : row?.by) || 0);
  const total = Math.max(0, Number(toSide ? totals?.to : totals?.by) || 0);
  const ratio = total > 0 ? Math.min(1, amount / total) : 0;
  return {
    side: toSide ? "to" : "by",
    amount,
    total,
    ratio,
    pct: Math.round(ratio * 1000) / 10,
  };
}

export function subAccountShare(debt, total, signedBalance) {
  const amount = Math.abs(Number(signedBalance(debt)) || 0);
  const ratio = total > 0 ? Math.min(1, amount / total) : 0;
  return {
    amount,
    total,
    ratio,
    pct: Math.round(ratio * 1000) / 10,
  };
}

export function subAccountShares(debts, signedBalance) {
  const list = Array.isArray(debts) ? debts : [];
  const total = list.reduce(
    (sum, debt) => sum + Math.abs(Number(signedBalance(debt)) || 0),
    0,
  );
  return {
    total,
    byId: Object.fromEntries(
      list.map((debt) => [
        String(debt.id),
        subAccountShare(debt, total, signedBalance),
      ]),
    ),
  };
}

export function p2pAverage(result) {
  const items = Array.isArray(result?.items) ? result.items : [];
  const average = items.find((item) =>
    /متوسط|average/i.test(String(item?.name || "")),
  );
  const value = Number((average || items[1])?.value);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function mergeP2PResults(results) {
  const list = (Array.isArray(results) ? results : [results]).filter(Boolean);
  const values = list
    .map((result) => p2pAverage(result))
    .filter((value) => value !== null);
  if (!values.length) return null;
  const average =
    values.reduce((total, value) => total + value, 0) / values.length;
  return {
    source:
      list
        .map((result) => result.source)
        .filter(Boolean)
        .join(" + ") || "P2P",
    items: [
      {
        name: "متوسط السوق",
        value: average,
      },
    ],
  };
}

export function buildParallelRate({
  mainResult,
  secondaryResult,
  mainCurrency,
  secondaryCurrency,
}) {
  const main = normalizeCurrencyCode(mainCurrency);
  const secondary = normalizeCurrencyCode(secondaryCurrency);
  if (!main || !secondary || main === secondary) return null;
  const mainPerUsdt = main === "USD" ? 1 : p2pAverage(mainResult);
  const secondaryPerUsdt =
    secondary === "USD" ? 1 : p2pAverage(secondaryResult);
  if (!mainPerUsdt || !secondaryPerUsdt) return null;
  const secondaryPerMain = secondaryPerUsdt / mainPerUsdt;
  if (!Number.isFinite(secondaryPerMain) || secondaryPerMain <= 0) return null;
  return {
    mainCurrency: main,
    secondaryCurrency: secondary,
    mainPerUsdt,
    secondaryPerUsdt,
    secondaryPerMain,
    source: mainResult?.source || secondaryResult?.source || "P2P",
  };
}

export function convertAtParallel(amount, rate) {
  const value = Number(amount);
  if (!rate || !Number.isFinite(value)) return null;
  return value * rate.secondaryPerMain;
}

export function formatParallelAmount(amount, rate) {
  const converted = convertAtParallel(amount, rate);
  if (
    converted == null ||
    !Number.isFinite(converted) ||
    !rate?.secondaryCurrency
  )
    return "";
  const absolute = Math.abs(converted);
  const decimals = absolute > 0 && absolute < 1 ? 4 : 2;
  const text = absolute.toLocaleString("en-US", {
    maximumFractionDigits: decimals,
  });
  return `≈ ${converted < 0 ? "-" : ""}${text} ${rate.secondaryCurrency}`;
}

export function formatParallelRate(rate) {
  const value = Number(rate?.secondaryPerMain);
  if (
    !Number.isFinite(value) ||
    value <= 0 ||
    !rate?.mainCurrency ||
    !rate?.secondaryCurrency
  )
    return "";
  const decimals = value < 0.01 ? 6 : value < 1 ? 4 : 2;
  return `1 ${rate.mainCurrency} ≈ ${value.toLocaleString("en-US", {
    maximumFractionDigits: decimals,
  })} ${rate.secondaryCurrency}`;
}
