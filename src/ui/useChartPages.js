import { useCallback, useMemo, useState } from "react";
import { buildChartPeriods } from "../charts";
import { buildChartPages } from "./chartPages";

export const useChartPages = ({ state, lang, active }) => {
  const [chartIndex, setChartIndex] = useState({
    week: null,
    month: null,
    year: null,
  });
  const periods = useMemo(() => {
    if (!state || !active) return { week: [], month: [], year: [] };
    const now = new Date();
    return {
      week: buildChartPeriods(state.debts, state.pays, "week", now),
      month: buildChartPeriods(state.debts, state.pays, "month", now),
      year: buildChartPeriods(state.debts, state.pays, "year", now),
    };
  }, [state, active]);
  const move = useCallback(
    (kind, delta) => {
      const list = periods[kind] || [];
      if (!list.length) return;
      setChartIndex((previous) => {
        const current = Math.min(
          list.length - 1,
          Math.max(0, previous[kind] ?? list.length - 1),
        );
        return {
          ...previous,
          [kind]: Math.max(0, Math.min(list.length - 1, current + delta)),
        };
      });
    },
    [periods],
  );
  const pages = useMemo(
    () =>
      buildChartPages({
        state,
        lang,
        periods,
        index: chartIndex,
        move,
        active,
      }),
    [state, lang, periods, chartIndex, move, active],
  );
  return { pages };
};
