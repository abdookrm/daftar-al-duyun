export {
  dateKeyOf,
  addDaysKey,
  addMonthsKey,
  startOfWeekKey,
  startOfMonthKey,
  endOfMonthKey,
  startOfYearKey,
  endOfYearKey,
  rangeForPeriod,
  previousRangeFor,
} from "./dates.js";
export {
  buildWaterfall,
  buildConcentration,
  buildHeatmap,
  buildClosure,
  buildCoverage,
  buildExecutiveBrief,
  buildContactBehavior,
  emptyConcentration,
  emptyHeatmap,
} from "./insights.js";

import { localDateKey } from "../format.js";
import {
  addDaysKey,
  dateKeyOf,
  daysBetween,
  periodLabel,
  previousRangeFor,
  rangeForPeriod,
  round,
} from "./dates.js";
import { buildSeries } from "./breakdowns.js";
import { buildHeatmap } from "./insights.js";
import { sideStats } from "./stats.js";

export const buildAnalytics = (
  state,
  {
    period = "month",
    anchor = localDateKey(),
    lang = "ar",
    topLimit = 7,
    today = localDateKey(),
    includeWindows = true,
    include = {},
  } = {},
) => {
  const safePeriod = ["day", "week", "month", "year"].includes(period)
    ? period
    : "month";
  const safeLimit = Math.max(1, Math.min(30, Number(topLimit) || 7));
  const requestedAnchor = dateKeyOf(anchor) || today;
  const safeAnchor = requestedAnchor > today ? today : requestedAnchor;
  const range = rangeForPeriod(safePeriod, safeAnchor, today);
  const previous = previousRangeFor(safePeriod, range);
  const unit =
    safePeriod === "year" ? "month" : safePeriod === "week" ? "day" : "day";
  const rangeWithUnit = { ...range, unit };
  const to = sideStats(
    state,
    "to",
    rangeWithUnit,
    previous,
    safeLimit,
    today,
    includeWindows,
    include,
  );
  const by = sideStats(
    state,
    "by",
    rangeWithUnit,
    previous,
    safeLimit,
    today,
    includeWindows,
    include,
  );
  const dailyWindow = includeWindows
    ? buildSeries(state, "to", addDaysKey(range.end, -29), range.end, "day")
    : [];
  const dailyWindowBy = includeWindows
    ? buildSeries(state, "by", addDaysKey(range.end, -29), range.end, "day")
    : [];
  const heatmapAll = include.heatmap
    ? buildHeatmap(state, "all", range.end, 84)
    : null;
  return {
    period: safePeriod,
    anchor: safeAnchor,
    range: {
      ...rangeWithUnit,
      label: periodLabel(safePeriod, range, lang),
      calendarDays: daysBetween(range.start, range.end),
    },
    previous: {
      ...previous,
      label: periodLabel(safePeriod, previous, lang),
    },
    topLimit: safeLimit,
    to,
    by,
    combined: {
      to: to.balance.closing,
      by: by.balance.closing,
      net: round(to.balance.closing - by.balance.closing),
      movement: round(to.movement.volume + by.movement.volume),
      operations:
        to.movement.operationCount + by.movement.operationCount,
    },
    dailyWindow,
    dailyWindowBy,
    heatmapAll,
  };
};
