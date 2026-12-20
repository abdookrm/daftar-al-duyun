import { currencyLabel, currencyOptions } from "./currencies.js";
import {
  currencySourceBase,
  isParallelCurrencySource,
} from "./currency-source.js";

const code = (value) => String(value || "").toUpperCase();

export const currencyRatesFor = (extension, result) => {
  const base = currencySourceBase(extension);
  const resultBase = code(result?.base);
  if (resultBase && resultBase !== base) return { base, rates: { [base]: 1 } };
  const items = Array.isArray(result?.items) ? result.items : [];
  const rates = { [base]: 1 };
  if (isParallelCurrencySource(extension)) {
    const storedRates = result?.rates;
    if (storedRates && typeof storedRates === "object") {
      for (const [unit, value] of Object.entries(storedRates)) {
        const normalized = code(unit);
        if (normalized && Number(value) > 0) rates[normalized] = Number(value);
      }
      return { base, rates };
    }
    const average =
      items.find((item) => /متوسط|average/i.test(String(item?.name || ""))) ||
      items[Math.min(1, items.length - 1)];
    const unit = code(average?.unit || extension?.config?.fiat || "SDG");
    if (unit && Number(average?.value) > 0) rates[unit] = Number(average.value);
    return { base, rates };
  }
  for (const item of items) {
    const unit = code(item?.unit);
    if (unit && Number(item?.value) > 0) rates[unit] = Number(item.value);
  }
  return { base, rates };
};

export const defaultCurrencyPair = ({
  base,
  available = [],
  currency,
  secondaryCurrency,
}) => {
  const list = available.filter(Boolean);
  const main = code(currency);
  const secondary = code(secondaryCurrency);
  const from = main || (list.includes(base) ? base : list[0] || base);
  const target = from === "USD" ? secondary : "USD";
  const supportedTo =
    list.find((item) => item === target && item !== from) ||
    list.find((item) => item !== from);
  const to = supportedTo || (target && target !== from ? target : base || from);
  return { from, to };
};

export const currencyConverterOptions = (lang, available = []) => {
  const all = currencyOptions(lang);
  const supported = new Set(available.filter(Boolean));
  const known = new Set(all.map(([value]) => value));
  return [
    ...all.filter(([value]) => supported.has(value)),
    ...all.filter(([value]) => !supported.has(value)),
    ...available
      .filter((value) => value && !known.has(value))
      .map((value) => [value, currencyLabel(value, lang)]),
  ];
};
