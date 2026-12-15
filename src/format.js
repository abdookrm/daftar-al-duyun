export const DEFAULT_CURRENCY = "SDG";

export const pad2 = (value) => String(value).padStart(2, "0");

export const currencyOf = (state) => {
  const code = String(state?.settings?.currency || DEFAULT_CURRENCY)
    .trim()
    .toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : DEFAULT_CURRENCY;
};

export const formatNumber = (value) => {
  const n = Number(value);
  return (Number.isFinite(n) ? Math.abs(n) : 0).toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
};

export const formatAmount = (value, currency = DEFAULT_CURRENCY) => {
  const n = Number(value);
  const safe = Number.isFinite(n) ? n : 0;
  const rounded = Math.round(Math.abs(safe) * 100) / 100;
  const sign = safe < 0 && rounded > 0 ? "-" : "";
  return `${sign}${formatNumber(rounded)} ${currency}`;
};

export const isIsoDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};

export const dateLabel = (value) => {
  if (!value) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) return String(value);
  return `${match[3]}/${match[2]}/${match[1]}`;
};

export const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
