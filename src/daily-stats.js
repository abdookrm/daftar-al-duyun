import { buildAnalytics } from "./analytics-core.js";
import { analyticsSignature, getCachedAnalytics } from "./analytics-cache.js";
import { localDateKey } from "./format.js";

const RUN_HOUR = 0;
const RUN_MINUTE = 0;
const RUN_SECOND = 5;
const MAX_TIMEOUT = 2147483647;

export const nextDailyStatsAt = (now = Date.now()) => {
  const next = new Date(now);
  next.setHours(RUN_HOUR, RUN_MINUTE, RUN_SECOND, 0);
  if (next.getTime() <= now) next.setDate(next.getDate() + 1);
  return next.getTime();
};

export async function runDailyStats(
  state,
  { signature = "", lang = "ar", today = localDateKey(), topLimit = 7 } = {},
) {
  if (!state) return null;
  const sig = analyticsSignature(
    signature || `${state.ts || 0}:${state.nid || 0}`,
  );
  const options = { anchor: today, lang, topLimit, today };
  const result = {};
  for (const period of ["day", "week", "month", "year"]) {
    result[period] = getCachedAnalytics(
      sig,
      { ...options, period, includeWindows: true },
      () =>
        buildAnalytics(state, {
          ...options,
          period,
          includeWindows: true,
        }),
    );
  }
  return result;
}

export function startDailyStats({
  getState,
  getSignature,
  getLang,
  onRun,
  now = () => Date.now(),
}) {
  let timer = null;
  let stopped = false;

  const arm = () => {
    if (stopped) return;
    const delay = Math.min(
      MAX_TIMEOUT,
      Math.max(1000, nextDailyStatsAt(now()) - now()),
    );
    timer = setTimeout(async () => {
      timer = null;
      if (stopped) return;
      try {
        const state = getState();
        if (state) {
          const result = await runDailyStats(state, {
            signature: getSignature?.() || "",
            lang: getLang?.() || "ar",
          });
          onRun?.(result);
        }
      } catch (error) {
        // A scheduled refresh must never interrupt the app.
      } finally {
        arm();
      }
    }, delay);
  };

  arm();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    timer = null;
  };
}
