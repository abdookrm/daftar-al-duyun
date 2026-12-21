import { currencyOf, localDateKey } from "./format.js";
import { buildAnalytics } from "./analytics-core.js";

export const STATS_FORMAT = "daftar-al-duyun-stats";
export const STATS_VERSION = 1;

const number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const round = (value) => Math.round(number(value) * 100) / 100;

const dateKey = (value) => {
  const text = String(value || "");
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(text);
  return match ? match[1] : "";
};

const addDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  date.setDate(date.getDate() + days);
  return localDateKey(date);
};

export function buildStatsSnapshot(
  state,
  { generatedAt = new Date().toISOString(), appVersion = "" } = {},
) {
  const contacts = Array.isArray(state?.contacts) ? state.contacts : [];
  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const paidByDebt = new Map();
  let paymentsIn = 0;
  let paymentsOut = 0;
  let lastPaymentAt = "";
  for (const payment of pays) {
    const amount = number(payment?.a);
    const debtId = String(payment?.d ?? "");
    paidByDebt.set(debtId, (paidByDebt.get(debtId) || 0) + amount);
    if (amount > 0) paymentsIn += amount;
    else if (amount < 0) paymentsOut += Math.abs(amount);
    const at = String(payment?.at || payment?.dt || "");
    if (at > lastPaymentAt) lastPaymentAt = at;
  }

  const asOf = new Date(generatedAt);
  const today = localDateKey(Number.isNaN(asOf.getTime()) ? new Date() : asOf);
  const soon = addDays(today, 7);
  let owedToMe = 0;
  let owedByMe = 0;
  let principalToMe = 0;
  let principalByMe = 0;
  let writtenOffToMe = 0;
  let writtenOffByMe = 0;
  let openDebts = 0;
  let settledDebts = 0;
  let writtenOffDebts = 0;
  let overdueDebts = 0;
  let dueSoonDebts = 0;
  let lastDebtAt = "";
  for (const debt of debts) {
    const writeOffDate = dateKey(debt?.writeOff?.date);
    const writeOff = Boolean(
      debt?.writeOff && (!writeOffDate || writeOffDate <= today),
    );
    const balance = writeOff
      ? 0
      : number(debt?.ao) + (paidByDebt.get(String(debt?.id ?? "")) || 0);
    const principal = Math.abs(number(debt?.ao));
    if (writeOff) writtenOffDebts += 1;
    if (debt?.debtor) {
      owedToMe += balance;
      principalToMe += principal;
      if (writeOff) writtenOffToMe += principal;
    } else {
      owedByMe += balance;
      principalByMe += principal;
      if (writeOff) writtenOffByMe += principal;
    }
    const isSettled =
      Boolean(debt?.settled) || writeOff || Math.abs(balance) < 0.005;
    if (isSettled) {
      settledDebts += 1;
    } else {
      openDebts += 1;
      const due = dateKey(debt?.due);
      if (due && due < today) overdueDebts += 1;
      else if (due && due <= soon) dueSoonDebts += 1;
    }
    const incurred = dateKey(debt?.di);
    if (incurred > lastDebtAt) lastDebtAt = incurred;
  }

  const compactSide = (side) => ({
    balance: side.balance,
    movement: side.movement,
    rates: side.rates,
    aging: {
      openAmount: side.aging.openAmount,
      openCount: side.aging.openCount,
      overdueAmount: side.aging.overdueAmount,
      overdueCount: side.aging.overdueCount,
    },
    buckets: side.buckets,
    frequency: side.frequency,
  });
  const analytics = buildAnalytics(state, {
    period: "month",
    anchor: today,
    today,
    includeWindows: false,
  });

  return {
    format: STATS_FORMAT,
    version: STATS_VERSION,
    schemaVersion: Number(state?.schemaVersion) || 1,
    generatedAt,
    appVersion: String(appVersion || ""),
    currency: currencyOf(state),
    counts: {
      contacts: contacts.length,
      debts: debts.length,
      openDebts,
      settledDebts,
      writtenOffDebts,
      payments: pays.length,
      overdueDebts,
      dueSoonDebts,
      transactions: debts.length + pays.length,
    },
    totals: {
      owedToMe: round(owedToMe),
      owedByMe: round(owedByMe),
      net: round(owedToMe - owedByMe),
      principalToMe: round(principalToMe),
      principalByMe: round(principalByMe),
      writtenOffToMe: round(writtenOffToMe),
      writtenOffByMe: round(writtenOffByMe),
      paymentsIn: round(paymentsIn),
      paymentsOut: round(paymentsOut),
      cashIn: round(principalByMe - writtenOffByMe + paymentsIn),
      cashOut: round(principalToMe - writtenOffToMe + paymentsOut),
      volume: round(
        principalByMe -
          writtenOffByMe +
          paymentsIn +
          principalToMe -
          writtenOffToMe +
          paymentsOut,
      ),
    },
    activity: {
      lastDebtAt: lastDebtAt || null,
      lastPaymentAt: lastPaymentAt || null,
    },
    analytics: {
      period: analytics.period,
      anchor: analytics.anchor,
      range: analytics.range,
      to: compactSide(analytics.to),
      by: compactSide(analytics.by),
    },
  };
}

export function parseStatsSnapshot(input) {
  let stats = input;
  if (typeof stats === "string") {
    try {
      stats = JSON.parse(stats);
    } catch (error) {
      throw new Error("ملف الإحصائيات ليس JSON صالحًا.");
    }
  }
  if (
    !stats ||
    typeof stats !== "object" ||
    stats.format !== STATS_FORMAT ||
    stats.version !== STATS_VERSION ||
    !stats.counts ||
    !stats.totals
  )
    throw new Error("الملف لا يحتوي إحصائيات دفتر الديون الصالحة.");
  return stats;
}
