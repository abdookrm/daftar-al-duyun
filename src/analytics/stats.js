import {
  addDaysKey,
  addMonthsKey,
  addYearsKey,
  daysBetween,
  round,
  startOfMonthKey,
  startOfWeekKey,
  startOfYearKey,
} from "./dates.js";
import {
  amountBuckets,
  compare,
  frequencyBuckets,
  median,
  operationsForSide,
  pct,
  sideBalanceAt,
} from "./operations.js";
import {
  agingBuckets,
  buildCustomers,
  buildSeries,
  buildTransactions,
} from "./breakdowns.js";
import {
  buildClosure,
  buildConcentration,
  buildExecutiveBrief,
  buildHeatmap,
  buildWaterfall,
  emptyConcentration,
  emptyHeatmap,
} from "./insights.js";

const emptyCustomers = () => ({
  top: [],
  rest: {
    count: 0,
    newDebts: 0,
    payments: 0,
    activity: 0,
    balance: 0,
    operations: 0,
  },
  all: [],
});

const emptyTransactions = () => ({
  top: [],
  rest: { count: 0, amount: 0, average: 0 },
  all: [],
});

const emptyAging = () => ({
  rows: [],
  openAmount: 0,
  openCount: 0,
  overdueAmount: 0,
  overdueCount: 0,
});

export const sideStats = (
  state,
  side,
  range,
  previous,
  limit,
  todayKey,
  includeWindows = true,
  include = {},
) => {
  const includeCustomers = include.customers !== false;
  const includeBuckets = include.buckets !== false;
  const includeAging = include.aging !== false;
  const includeTransactions = include.transactions !== false;
  const includeSeries = include.series !== false;
  const includeHeatmap = include.heatmap === true;
  const needCustomers = includeCustomers || includeBuckets;
  const {
    operations,
    newDebtTotal,
    newDebtCount,
    writtenOffTotal,
    writtenOffCount,
    writtenOffReduction,
    writtenOffNewPrincipal,
    zeroDebtCount,
    paymentReductionTotal,
    paymentIncreaseTotal,
    paymentCount,
    activeDates,
    customers,
  } = operationsForSide(state, side, range.start, range.end);
  const opening = sideBalanceAt(state, side, addDaysKey(range.start, -1));
  const closing = sideBalanceAt(state, side, range.end);
  const additions = round(newDebtTotal + paymentIncreaseTotal);
  const balanceAdditions = round(additions + writtenOffNewPrincipal);
  const reductions = round(paymentReductionTotal);
  const volume = round(additions + reductions);
  const calendarDays = daysBetween(range.start, range.end);
  const activeDays = activeDates.size;
  const operationCount = newDebtCount + paymentCount;
  const customerCount = customers.size;
  const amounts = operations.map((operation) => operation.amount);
  const avgOperation = operationCount ? volume / operationCount : 0;
  const collectionBase = opening + additions;
  const previousStats = previous
    ? {
        opening: sideBalanceAt(state, side, addDaysKey(previous.start, -1)),
        closing: sideBalanceAt(state, side, previous.end),
      }
    : null;
  const previousOps = previous
    ? operationsForSide(state, side, previous.start, previous.end)
    : null;
  const previousVolume = previousOps
    ? round(
        previousOps.newDebtTotal +
          previousOps.paymentIncreaseTotal +
          previousOps.paymentReductionTotal,
      )
    : 0;
  const previousAdditions = previousOps
    ? round(previousOps.newDebtTotal + previousOps.paymentIncreaseTotal)
    : 0;
  const previousReductions = previousOps
    ? round(previousOps.paymentReductionTotal)
    : 0;
  const previousCalendarDays = previous
    ? daysBetween(previous.start, previous.end)
    : 0;
  const previousCollectionBase = previousStats
    ? previousStats.opening + previousAdditions
    : 0;
  const previousAvgPerCalendarDay = previousCalendarDays
    ? round(previousVolume / previousCalendarDays)
    : 0;
  const previousCollectionRate = pct(
    previousReductions,
    previousCollectionBase,
  );
  const avgPerCalendarDay = round(calendarDays ? volume / calendarDays : 0);
  const collectionRate = pct(reductions, collectionBase);
  const settlementRate = pct(reductions, additions);
  const customersRows = needCustomers
    ? buildCustomers(state, side, range.start, range.end, limit)
    : emptyCustomers();
  const aging = includeAging
    ? agingBuckets(state, side, range.end, todayKey)
    : emptyAging();
  const waterfall = buildWaterfall({
    balance: { opening, closing },
    movement: {
      additions,
      balanceAdditions,
      reductions,
      writtenOffDebts: writtenOffTotal,
    },
  });
  const concentration = includeCustomers
    ? buildConcentration(customersRows.all)
    : emptyConcentration();
  const heatmap = includeHeatmap
    ? buildHeatmap(state, side, range.end, 84)
    : emptyHeatmap();
  const closure = buildClosure(state, side, todayKey);
  const brief = includeCustomers
    ? buildExecutiveBrief({
        side,
        balance: { opening, closing },
        movement: { reductions, newDebts: newDebtTotal },
        rates: { calendarDays },
        customers: customersRows.all,
        todayKey,
      })
    : null;
  return {
    side,
    range: { ...range, calendarDays, activeDays },
    balance: {
      opening,
      closing,
      change: round(closing - opening),
    },
    movement: {
      additions,
      balanceAdditions,
      reductions,
      newDebts: round(newDebtTotal),
      writtenOffDebts: round(writtenOffTotal),
      writtenOffCount,
      writtenOffReduction: round(writtenOffReduction),
      writtenOffNewPrincipal: round(writtenOffNewPrincipal),
      zeroDebtCount,
      paymentReductions: round(paymentReductionTotal),
      paymentIncreases: round(paymentIncreaseTotal),
      volume,
      operationCount,
      newDebtCount,
      paymentCount,
    },
    rates: {
      avgOperation: round(avgOperation),
      medianOperation: round(median(amounts)),
      avgPerCalendarDay,
      avgPerActiveDay: round(activeDays ? volume / activeDays : 0),
      activityRatio: pct(activeDays, calendarDays),
      collectionRate,
      settlementRate,
      avgOpsPerCustomer: round(customerCount ? operationCount / customerCount : 0),
      activeDays,
      calendarDays,
      customerCount,
    },
    compare: {
      balance: previousStats
        ? compare(closing, previousStats.closing)
        : compare(closing, 0),
      volume: previousOps ? compare(volume, previousVolume) : compare(volume, 0),
      rates: {
        avgPerCalendarDay: compare(
          avgPerCalendarDay,
          previousAvgPerCalendarDay,
        ),
        collectionRate: compare(collectionRate, previousCollectionRate),
      },
    },
    customers: includeCustomers ? customersRows : emptyCustomers(),
    transactions: includeTransactions
      ? buildTransactions(operations, limit)
      : emptyTransactions(),
    buckets: includeBuckets ? amountBuckets(operations) : [],
    frequency: includeBuckets ? frequencyBuckets(customersRows.all) : [],
    aging,
    waterfall,
    concentration,
    heatmap,
    closure,
    brief,
    series: includeSeries
      ? buildSeries(state, side, range.start, range.end, range.unit)
      : [],
    windows: includeWindows
      ? {
          daily: buildSeries(
            state,
            side,
            addDaysKey(range.end, -29),
            range.end,
            "day",
          ),
          weekly: buildSeries(
            state,
            side,
            addDaysKey(startOfWeekKey(range.end), -7 * 11),
            range.end,
            "week",
          ),
          monthly: buildSeries(
            state,
            side,
            addMonthsKey(startOfMonthKey(range.end), -11),
            range.end,
            "month",
          ),
          yearly: buildSeries(
            state,
            side,
            addYearsKey(startOfYearKey(range.end), -4),
            range.end,
            "year",
          ),
        }
      : {},
  };
};
