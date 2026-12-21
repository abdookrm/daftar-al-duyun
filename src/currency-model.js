import { normalizeCurrencyCode } from "./currencies.js";
import { currencyOf } from "./format.js";

export const debtCurrency = (debt, state) => {
  const fallback = currencyOf(state);
  return normalizeCurrencyCode(debt?.currency, fallback) || fallback;
};

export const groupDebtsByCurrency = (debts, state) => {
  const groups = new Map();
  for (const debt of Array.isArray(debts) ? debts : []) {
    const code = debtCurrency(debt, state);
    const list = groups.get(code) || [];
    list.push(debt);
    groups.set(code, list);
  }
  return groups;
};

export const convertAmount = (amount, rate) => {
  const value = Number(amount);
  const factor = Number(rate);
  if (!Number.isFinite(value) || !Number.isFinite(factor) || factor <= 0)
    return 0;
  return Math.round(value * factor * 100) / 100;
};
