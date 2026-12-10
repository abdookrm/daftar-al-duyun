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
  const customersRows = needCustomers
    ? buildCustomers(state, side, range.start, range.end, limit)
    : emptyCustomers();
  const aging = includeAging
    ? agingBuckets(state, side, range.end, todayKey)
    : emptyAging();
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
      avgPerCalendarDay: round(calendarDays ? volume / calendarDays : 0),
      avgPerActiveDay: round(activeDays ? volume / activeDays : 0),
      activityRatio: pct(activeDays, calendarDays),
      collectionRate: pct(reductions, collectionBase),
      settlementRate: pct(reductions, additions),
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
    },
    customers: includeCustomers ? customersRows : emptyCustomers(),
    transactions: includeTransactions
      ? buildTransactions(operations, limit)
      : emptyTransactions(),
    buckets: includeBuckets ? amountBuckets(operations) : [],
    frequency: includeBuckets ? frequencyBuckets(customersRows.all) : [],
    aging,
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
