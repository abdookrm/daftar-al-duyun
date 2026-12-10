import {
  addDaysKey,
  addMonthsKey,
  addYearsKey,
  dateKeyOf,
  dateOf,
  endOfMonthKey,
  endOfYearKey,
  num,
  round,
  startOfMonthKey,
  startOfWeekKey,
  startOfYearKey,
} from "./dates.js";
import {
  debtBalanceAt,
  debtSide,
  operationsForSide,
  paymentDate,
  paymentsByDebtAt,
  pct,
  sideBalanceAt,
} from "./operations.js";

export const agingBuckets = (state, side, asOf, todayKey) => {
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

export const buildSeries = (state, side, start, end, unit) => {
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

export const buildCustomers = (state, side, start, end, limit) => {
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

export const buildTransactions = (operations, limit) => {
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
