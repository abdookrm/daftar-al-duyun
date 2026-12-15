import {
  buildMonthSeries,
  buildWeekSeries,
  buildYearSeries,
} from "../charts";
import { dateLabel, localDateKey } from "../format";
import { isRtl, translate } from "../i18n.js";
import {
  MONTHS_AR,
  MONTHS_AR_SHORT,
  MONTHS_EN,
  WEEKDAYS_AR,
  WEEKDAYS_EN,
} from "./helpers";

const page = ({ kind, title, heading, buildData, list, index, move, lang }) => {
  if (!list.length) return null;
  const current = Math.min(list.length - 1, Math.max(0, index ?? list.length - 1));
  const period = list[current];
  const data = buildData(period).map((point) => ({ ...point }));
  return {
    key: kind,
    title,
    heading: typeof heading === "function" ? heading(period) : heading,
    data: isRtl(lang) ? data.reverse() : data,
    canPrev: current > 0,
    canNext: current < list.length - 1,
    onPrev: () => move(kind, -1),
    onNext: () => move(kind, 1),
  };
};

export const buildChartPages = ({
  state,
  lang,
  periods,
  index,
  move,
  active,
}) => {
  if (!state || !active) return [];
  const weekdays = isRtl(lang) ? WEEKDAYS_AR : WEEKDAYS_EN;
  const months = isRtl(lang) ? MONTHS_AR : MONTHS_EN;
  const shortMonths = isRtl(lang) ? MONTHS_AR_SHORT : MONTHS_EN;
  return [
    page({
      kind: "week",
      title: translate(lang, "أسبوع"),
      heading: (period) =>
        `${dateLabel(localDateKey(period.start))} — ${dateLabel(localDateKey(period.end))}`,
      list: periods.week,
      index: index.week,
      move,
      lang,
      buildData: (period) =>
        buildWeekSeries(state.debts, state.pays, period.anchor).map((point) => ({
          ...point,
          label: weekdays[point.weekday],
          tooltipLabel: `${weekdays[point.weekday]} · ${dateLabel(point.date)}`,
        })),
    }),
    page({
      kind: "month",
      title: translate(lang, "شهر"),
      heading: (period) =>
        `${months[period.start.getMonth()]} ${period.start.getFullYear()}`,
      list: periods.month,
      index: index.month,
      move,
      lang,
      buildData: (period) => {
        const month = period.start.getMonth();
        return buildMonthSeries(state.debts, state.pays, period.anchor).map(
          (point) => ({
            ...point,
            label: String(point.label),
            tooltipLabel: `${months[month]} · ${point.label}`,
          }),
        );
      },
    }),
    page({
      kind: "year",
      title: translate(lang, "سنة"),
      heading: (period) => String(period.start.getFullYear()),
      list: periods.year,
      index: index.year,
      move,
      lang,
      buildData: (period) => {
        const year = period.start.getFullYear();
        return buildYearSeries(
          state.debts,
          state.pays,
          period.anchor,
          shortMonths,
        ).map((point) => ({
          ...point,
          tooltipLabel: `${point.label} ${year}`,
        }));
      },
    }),
  ].filter(Boolean);
};
