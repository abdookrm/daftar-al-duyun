import { localDateKey } from "../format.js";
import { localeOf } from "../i18n.js";

export const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const round = (value, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(num(value) * factor) / factor;
};

export const dateKeyOf = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
};

export const dateOf = (key) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
  if (!match) return null;
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return localDateKey(date) === key ? date : null;
};

export const keyOf = (date) => localDateKey(date);

export const addDaysKey = (key, days) => {
  const date = dateOf(key);
  if (!date) return key;
  date.setDate(date.getDate() + days);
  return keyOf(date);
};

export const addMonthsKey = (key, months) => {
  const date = dateOf(key);
  if (!date) return key;
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(day, last));
  return keyOf(date);
};

export const addYearsKey = (key, years) => addMonthsKey(key, years * 12);

export const startOfWeekKey = (key) => {
  const date = dateOf(key);
  if (!date) return key;
  return addDaysKey(key, -((date.getDay() + 1) % 7));
};

export const startOfMonthKey = (key) => `${String(key).slice(0, 7)}-01`;

export const endOfMonthKey = (key) => {
  const date = dateOf(startOfMonthKey(key));
  if (!date) return key;
  return keyOf(new Date(date.getFullYear(), date.getMonth() + 1, 0));
};

export const startOfYearKey = (key) => `${String(key).slice(0, 4)}-01-01`;

export const endOfYearKey = (key) => `${String(key).slice(0, 4)}-12-31`;

export const daysBetween = (start, end) => {
  const left = dateOf(start);
  const right = dateOf(end);
  if (!left || !right) return 0;
  return Math.max(0, Math.round((right - left) / 86400000) + 1);
};

export const monthLabel = (key, lang) => {
  const date = dateOf(startOfMonthKey(key));
  if (!date) return key;
  return date.toLocaleDateString(localeOf(lang), {
    month: "long",
    year: "numeric",
  });
};

export const dayLabel = (key, lang) => {
  const date = dateOf(key);
  if (!date) return key;
  return date.toLocaleDateString(localeOf(lang), {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

export const yearLabel = (key) => String(key).slice(0, 4);

export const rangeForPeriod = (
  period,
  anchorKey,
  todayKey = localDateKey(),
) => {
  const anchor = dateKeyOf(anchorKey) || todayKey;
  const today = dateKeyOf(todayKey) || anchor;
  if (period === "day") {
    const end = anchor > today ? today : anchor;
    return { start: end, end };
  }
  if (period === "week") {
    const end = anchor > today ? today : anchor;
    return { start: addDaysKey(end, -6), end };
  }
  if (period === "year") {
    const start = startOfYearKey(anchor);
    const naturalEnd = endOfYearKey(anchor);
    return { start, end: naturalEnd > today ? today : naturalEnd };
  }
  const start = startOfMonthKey(anchor);
  const naturalEnd = endOfMonthKey(anchor);
  return { start, end: naturalEnd > today ? today : naturalEnd };
};

export const previousRangeFor = (period, range) => {
  if (period === "day") {
    const day = addDaysKey(range.start, -1);
    return { start: day, end: day };
  }
  if (period === "week") {
    return {
      start: addDaysKey(range.start, -7),
      end: addDaysKey(range.end, -7),
    };
  }
  const span = Math.max(1, daysBetween(range.start, range.end));
  if (period === "year") {
    const start = addYearsKey(startOfYearKey(range.start), -1);
    const naturalEnd = endOfYearKey(start);
    const end = addDaysKey(start, span - 1);
    return { start, end: end > naturalEnd ? naturalEnd : end };
  }
  const start = addMonthsKey(startOfMonthKey(range.start), -1);
  const naturalEnd = endOfMonthKey(start);
  const end = addDaysKey(start, span - 1);
  return { start, end: end > naturalEnd ? naturalEnd : end };
};

export const periodLabel = (period, range, lang) => {
  if (period === "day") return dayLabel(range.start, lang);
  if (period === "week") {
    return `${dayLabel(range.start, lang)} — ${dayLabel(range.end, lang)}`;
  }
  if (period === "year") return yearLabel(range.start);
  return monthLabel(range.start, lang);
};
