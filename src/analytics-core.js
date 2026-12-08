import { localDateKey } from "./format.js";

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const round = (value, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round(num(value) * factor) / factor;
};

const pad = (value) => String(value).padStart(2, "0");

export const dateKeyOf = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
};

const dateOf = (key) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

const keyOf = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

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

const addYearsKey = (key, years) => addMonthsKey(key, years * 12);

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

const daysBetween = (start, end) => {
  const left = dateOf(start);
  const right = dateOf(end);
  if (!left || !right) return 0;
  return Math.max(0, Math.round((right - left) / 86400000) + 1);
};

const monthLabel = (key, lang) => {
  const date = dateOf(startOfMonthKey(key));
  if (!date) return key;
  return date.toLocaleDateString(lang === "en" ? "en" : "ar", {
    month: "long",
    year: "numeric",
  });
};

const dayLabel = (key, lang) => {
  const date = dateOf(key);
  if (!date) return key;
  return date.toLocaleDateString(lang === "en" ? "en" : "ar", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const yearLabel = (key) => String(key).slice(0, 4);

export const rangeForPeriod = (period, anchorKey, todayKey = localDateKey()) => {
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
  if (period === "year") {
    return {
      start: addYearsKey(range.start, -1),
      end: addYearsKey(range.end, -1),
    };
  }
  return {
    start: addMonthsKey(startOfMonthKey(range.start), -1),
    end: addMonthsKey(endOfMonthKey(range.start), -1),
  };
};

const periodLabel = (period, range, lang) => {
  if (period === "day") return dayLabel(range.start, lang);
  if (period === "week") {
    return `${dayLabel(range.start, lang)} — ${dayLabel(range.end, lang)}`;
  }
  if (period === "year") return yearLabel(range.start);
  return monthLabel(range.start, lang);
};

const debtSide = (debt) => (debt?.debtor ? "to" : "by");

const paymentDate = (payment) =>
  dateKeyOf(payment?.dt) || dateKeyOf(payment?.at);

const paymentReduction = (side, amount) => Math.max(0, -amount);

const paymentIncrease = (side, amount) => Math.max(0, amount);

const median = (values) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};

const pct = (part, whole) => (whole > 0 ? round((part / whole) * 100, 1) : 0);

const compare = (current, previous) => {
  const delta = current - previous;
  return {
    previous: round(previous),
    current: round(current),
    delta: round(delta),
    pct: previous > 0 ? round((delta / previous) * 100, 1) : null,
  };
};

const paymentsByDebtAt = (pays, cutoff) => {
  const byDebt = new Map();
  for (const payment of pays) {
    const date = paymentDate(payment);
    if (!date || date > cutoff) continue;
    const key = String(payment?.d);
    byDebt.set(key, (byDebt.get(key) || 0) + num(payment.a));
  }
  return byDebt;
};

const debtBalanceAt = (debt, paid, cutoff) => {
  const created = dateKeyOf(debt?.di);
  if (!created || created > cutoff) return 0;
  return Math.max(0, num(debt?.ao) + paid);
};

const sideBalanceAt = (state, side, cutoff) => {
  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const paidByDebt = paymentsByDebtAt(pays, cutoff);
  let total = 0;
  for (const debt of debts) {
    if (debtSide(debt) !== side) continue;
    total += debtBalanceAt(
      debt,
      paidByDebt.get(String(debt?.id)) || 0,
      cutoff,
    );
  }
  return round(total);
};

const operationsForSide = (state, side, start, end) => {
  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const contacts = Array.isArray(state?.contacts) ? state.contacts : [];
  const contactById = new Map(
    contacts.map((contact) => [String(contact?.id), contact]),
  );
  const debtById = new Map(debts.map((debt) => [String(debt?.id), debt]));
  const operations = [];
  let newDebtTotal = 0;
  let newDebtCount = 0;
  let paymentReductionTotal = 0;
  let paymentIncreaseTotal = 0;
  let paymentCount = 0;
  const activeDates = new Set();
  const customers = new Set();

  for (const debt of debts) {
    if (debtSide(debt) !== side) continue;
    const created = dateKeyOf(debt.di);
    if (!created || created < start || created > end) continue;
    const contact = contactById.get(String(debt?.c));
    const amount = Math.abs(num(debt.ao));
    newDebtTotal += amount;
    newDebtCount += 1;
    activeDates.add(created);
    if (debt?.c != null) customers.add(String(debt.c));
    operations.push({
      kind: "debt",
      id: debt.id,
      date: created,
      amount,
      customerId: debt.c,
      customer: String(contact?.n || ""),
      phone: String(contact?.ph || ""),
      description: String(debt.desc || ""),
      due: dateKeyOf(debt.due),
    });
  }

  for (const payment of pays) {
    const debt = debtById.get(String(payment?.d));
    if (!debt || debtSide(debt) !== side) continue;
    const date = paymentDate(payment);
    if (!date || date < start || date > end) continue;
    const amount = num(payment.a);
    const contact = contactById.get(String(debt?.c));
    const reduction = paymentReduction(side, amount);
    const increase = paymentIncrease(side, amount);
    paymentReductionTotal += reduction;
    paymentIncreaseTotal += increase;
    paymentCount += 1;
    activeDates.add(date);
    if (debt?.c != null) customers.add(String(debt.c));
    operations.push({
      kind: "payment",
      id: payment.id,
      date,
      amount: Math.abs(amount),
      reduction,
      increase,
      customerId: debt.c,
      customer: String(contact?.n || ""),
      phone: String(contact?.ph || ""),
      description: String(payment.n || payment.r || ""),
    });
  }

  return {
    operations,
    newDebtTotal: round(newDebtTotal),
    newDebtCount,
    paymentReductionTotal: round(paymentReductionTotal),
    paymentIncreaseTotal: round(paymentIncreaseTotal),
    paymentCount,
    activeDates,
    customers,
  };
};

const amountBuckets = (operations) => {
  const definitions = [
    { id: "under10", min: 0, max: 10, ar: "أقل من 10", en: "Under 10" },
    { id: "10to50", min: 10, max: 50, ar: "10 – 50", en: "10 – 50" },
    { id: "50to100", min: 50, max: 100, ar: "50 – 100", en: "50 – 100" },
    { id: "100to500", min: 100, max: 500, ar: "100 – 500", en: "100 – 500" },
    { id: "over500", min: 500, max: null, ar: "أكثر من 500", en: "Over 500" },
  ];
  return definitions.map((bucket) => {
    const rows = operations.filter(
      (operation) =>
        operation.amount >= bucket.min &&
        (bucket.max == null || operation.amount < bucket.max),
    );
    const total = rows.reduce((sum, row) => sum + row.amount, 0);
    return {
      id: bucket.id,
      label: bucket,
      count: rows.length,
      total: round(total),
      average: rows.length ? round(total / rows.length) : 0,
      share: pct(total, operations.reduce((sum, row) => sum + row.amount, 0)),
    };
  });
};

const frequencyBuckets = (customers) => {
  const definitions = [
    { id: "once", min: 1, max: 1, ar: "عملية واحدة", en: "One operation" },
    { id: "2to3", min: 2, max: 3, ar: "2 – 3 عمليات", en: "2 – 3 operations" },
    { id: "4to6", min: 4, max: 6, ar: "4 – 6 عمليات", en: "4 – 6 operations" },
    { id: "7to10", min: 7, max: 10, ar: "7 – 10 عمليات", en: "7 – 10 operations" },
    { id: "over10", min: 11, max: null, ar: "أكثر من 10", en: "Over 10" },
  ];
  return definitions.map((bucket) => {
    const rows = customers.filter(
      (customer) =>
        customer.operations >= bucket.min &&
        (bucket.max == null || customer.operations <= bucket.max),
    );
    return {
      id: bucket.id,
      label: bucket,
      customers: rows.length,
      operations: rows.reduce((sum, row) => sum + row.operations, 0),
      activity: round(rows.reduce((sum, row) => sum + row.activity, 0)),
    };
  });
};

const agingBuckets = (state, side, asOf, todayKey) => {
  const definitions = [
    { id: "0to30", min: 0, max: 30, ar: "0 – 30 يومًا", en: "0 – 30 days" },
    { id: "31to60", min: 31, max: 60, ar: "31 – 60 يومًا", en: "31 – 60 days" },
    { id: "61to90", min: 61, max: 90, ar: "61 – 90 يومًا", en: "61 – 90 days" },
    { id: "over90", min: 91, max: null, ar: "أكثر من 90 يومًا", en: "Over 90 days" },
  ];
  const rows = definitions.map((bucket) => ({
    id: bucket.id,
    label: bucket,
    count: 0,
    amount: 0,
    customers: new Set(),
  }));
  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const paidByDebt = paymentsByDebtAt(pays, asOf);
  let overdueAmount = 0;
  let overdueCount = 0;
  let openAmount = 0;
  let openCount = 0;
  for (const debt of debts) {
    if (debtSide(debt) !== side) continue;
    const balance = debtBalanceAt(
      debt,
      paidByDebt.get(String(debt?.id)) || 0,
      asOf,
    );
    if (balance < 0.005) continue;
    const created = dateKeyOf(debt.di);
    const reference = dateKeyOf(debt.due) || created;
    const age = Math.max(
      0,
      Math.round((dateOf(asOf) - dateOf(reference)) / 86400000),
    );
    const bucket = rows.find(
      (row) => age >= row.label.min &&
        (row.label.max == null || age <= row.label.max),
    );
    if (bucket) {
      bucket.count += 1;
      bucket.amount += balance;
      bucket.customers.add(String(debt.c));
    }
    openAmount += balance;
    openCount += 1;
    if (dateKeyOf(debt.due) && dateKeyOf(debt.due) < todayKey) {
      overdueAmount += balance;
      overdueCount += 1;
    }
  }
  return {
    rows: rows.map((row) => ({
      id: row.id,
      label: row.label,
      count: row.count,
      amount: round(row.amount),
      customers: row.customers.size,
      share: pct(row.amount, openAmount),
    })),
    openAmount: round(openAmount),
    openCount,
    overdueAmount: round(overdueAmount),
    overdueCount,
  };
};

const buildSeries = (state, side, start, end, unit) => {
  const points = [];
  let cursor = start;
  while (cursor <= end) {
    let pointStart = cursor;
    let pointEnd = cursor;
    if (unit === "week") {
      pointStart = startOfWeekKey(cursor);
      pointEnd = addDaysKey(pointStart, 6);
      cursor = addDaysKey(pointEnd, 1);
    } else if (unit === "month") {
      pointStart = startOfMonthKey(cursor);
      pointEnd = endOfMonthKey(cursor);
      cursor = addMonthsKey(pointStart, 1);
    } else if (unit === "year") {
      pointStart = startOfYearKey(cursor);
      pointEnd = endOfYearKey(cursor);
      cursor = addYearsKey(pointStart, 1);
    } else {
      cursor = addDaysKey(cursor, 1);
    }
    const clippedStart = pointStart < start ? start : pointStart;
    const clippedEnd = pointEnd > end ? end : pointEnd;
    if (clippedStart > clippedEnd) continue;
    const ops = operationsForSide(state, side, clippedStart, clippedEnd);
    points.push({
      start: clippedStart,
      end: clippedEnd,
      key: pointStart,
      label: pointStart,
      unit,
      additions: round(ops.newDebtTotal + ops.paymentIncreaseTotal),
      reductions: round(ops.paymentReductionTotal),
      newDebts: round(ops.newDebtTotal),
      payments: round(ops.paymentReductionTotal),
      operations: ops.newDebtCount + ops.paymentCount,
      closing: sideBalanceAt(state, side, clippedEnd),
      active: ops.activeDates.size,
    });
  }
  return points;
};

const buildCustomers = (state, side, start, end, limit) => {
  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const contacts = Array.isArray(state?.contacts) ? state.contacts : [];
  const contactById = new Map(
    contacts.map((contact) => [String(contact?.id), contact]),
  );
  const debtById = new Map(debts.map((debt) => [String(debt?.id), debt]));
  const paidByDebt = paymentsByDebtAt(pays, end);
  const rows = new Map();
  const rowFor = (debt) => {
    const key = String(debt?.c ?? `debt-${debt?.id}`);
    if (!rows.has(key)) {
      const contact = contactById.get(String(debt?.c));
      rows.set(key, {
        id: debt?.c ?? key,
        name: String(contact?.n || ""),
        phone: String(contact?.ph || ""),
        newDebts: 0,
        payments: 0,
        activity: 0,
        operations: 0,
        balance: 0,
      });
    }
    return rows.get(key);
  };
  for (const debt of debts) {
    if (debtSide(debt) !== side) continue;
    const row = rowFor(debt);
    row.balance = round(
      row.balance +
        debtBalanceAt(
          debt,
          paidByDebt.get(String(debt?.id)) || 0,
          end,
        ),
    );
    const created = dateKeyOf(debt.di);
    if (created && created >= start && created <= end) {
      const amount = Math.abs(num(debt.ao));
      row.newDebts += amount;
      row.activity += amount;
      row.operations += 1;
    }
  }
  for (const payment of pays) {
    const debt = debtById.get(String(payment?.d));
    if (!debt || debtSide(debt) !== side) continue;
    const date = paymentDate(payment);
    if (!date || date < start || date > end) continue;
    const row = rowFor(debt);
    const amount = Math.abs(num(payment.a));
    row.payments += amount;
    row.activity += amount;
    row.operations += 1;
  }
  const all = [...rows.values()].filter(
    (row) => row.activity > 0 || row.balance > 0,
  );
  const sorted = all.sort(
    (left, right) =>
      right.activity - left.activity ||
      right.balance - left.balance ||
      left.name.localeCompare(right.name),
  );
  const top = sorted.slice(0, limit).map((row) => ({
    ...row,
    newDebts: round(row.newDebts),
    payments: round(row.payments),
    activity: round(row.activity),
  }));
  const restRows = sorted.slice(limit);
  const rest = {
    count: restRows.length,
    newDebts: round(restRows.reduce((sum, row) => sum + row.newDebts, 0)),
    payments: round(restRows.reduce((sum, row) => sum + row.payments, 0)),
    activity: round(restRows.reduce((sum, row) => sum + row.activity, 0)),
    balance: round(restRows.reduce((sum, row) => sum + row.balance, 0)),
    operations: restRows.reduce((sum, row) => sum + row.operations, 0),
  };
  return { top, rest, all };
};

const buildTransactions = (operations, limit) => {
  const sorted = [...operations].sort(
    (left, right) => right.amount - left.amount,
  );
  const top = sorted.slice(0, limit);
  const restRows = sorted.slice(limit);
  return {
    top,
    rest: {
      count: restRows.length,
      amount: round(restRows.reduce((sum, row) => sum + row.amount, 0)),
      average: restRows.length
        ? round(
            restRows.reduce((sum, row) => sum + row.amount, 0) /
              restRows.length,
          )
        : 0,
    },
    all: sorted,
  };
};

const sideStats = (
  state,
  side,
  range,
  previous,
  limit,
  todayKey,
  includeWindows = true,
) => {
  const { operations, newDebtTotal, newDebtCount, paymentReductionTotal, paymentIncreaseTotal, paymentCount, activeDates, customers } =
    operationsForSide(state, side, range.start, range.end);
  const opening = sideBalanceAt(state, side, addDaysKey(range.start, -1));
  const closing = sideBalanceAt(state, side, range.end);
  const additions = round(newDebtTotal + paymentIncreaseTotal);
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
  const customersRows = buildCustomers(state, side, range.start, range.end, limit);
  const aging = agingBuckets(state, side, range.end, todayKey);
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
      reductions,
      newDebts: round(newDebtTotal),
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
    customers: customersRows,
    transactions: buildTransactions(operations, limit),
    buckets: amountBuckets(operations),
    frequency: frequencyBuckets(customersRows.all),
    aging,
    series: buildSeries(state, side, range.start, range.end, range.unit),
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

export const buildAnalytics = (
  state,
  {
    period = "month",
    anchor = localDateKey(),
    lang = "ar",
    topLimit = 7,
    today = localDateKey(),
    includeWindows = true,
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
  );
  const by = sideStats(
    state,
    "by",
    rangeWithUnit,
    previous,
    safeLimit,
    today,
    includeWindows,
  );
  const dailyWindow = includeWindows
    ? buildSeries(state, "to", addDaysKey(range.end, -29), range.end, "day")
    : [];
  const dailyWindowBy = includeWindows
    ? buildSeries(state, "by", addDaysKey(range.end, -29), range.end, "day")
    : [];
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
  };
};
