import { buildAnalytics, rangeForPeriod } from "../analytics-core.js";
import { localDateKey } from "../format.js";
import { translate } from "../i18n.js";
import {
  buildRangeReport,
  datePart,
  monthBounds,
  monthKeyOf,
  monthLabel,
  periodLabel,
} from "./range.js";

export function buildMonthlyReport(
  state,
  key,
  { lang = "ar", today = localDateKey(), topLimit = 5, side = "all" } = {},
) {
  const month = String(key || monthKeyOf()).slice(0, 7);
  const bounds = monthBounds(month);
  const currentMonth = monthKeyOf(today);
  const asOf = month === currentMonth ? datePart(today) : bounds.end;
  return buildRangeReport(
    state,
    { start: bounds.start, end: bounds.end, asOf },
    {
      lang,
      topLimit,
      period: "month",
      label: monthLabel(month, lang),
      month,
      side,
    },
  );
}

export function buildPeriodReport(
  state,
  {
    period = "month",
    anchor = localDateKey(),
    lang = "ar",
    topLimit = 7,
    today = localDateKey(),
    side = "all",
  } = {},
) {
  const safePeriod = ["day", "week", "month", "year"].includes(period)
    ? period
    : "month";
  const safeToday = datePart(today) || localDateKey();
  const safeAnchor = datePart(anchor) || safeToday;
  const range = rangeForPeriod(safePeriod, safeAnchor, safeToday);
  const asOf = range.end;
  const report = buildRangeReport(
    state,
    { start: range.start, end: range.end, asOf },
    {
      lang,
      topLimit,
      period: safePeriod,
      label: periodLabel(safePeriod, range, lang),
      side,
    },
  );
  return {
    ...report,
    analytics: buildAnalytics(state, {
      period: safePeriod,
      anchor: safeAnchor,
      lang,
      topLimit,
      today: asOf,
      includeWindows: false,
    }),
  };
}

const reportTitleKeys = {
  day: "تقرير يومي",
  week: "تقرير أسبوعي",
  year: "تقرير سنوي",
  month: "تقرير شهري",
};

export const reportTitle = (period, lang = "ar") =>
  translate(lang, reportTitleKeys[period] || reportTitleKeys.month);
