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
  debtWriteOffDate,
  paymentDate,
  paymentsByDebtAt,
  pct,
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
    items: [],
  }));
  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const contacts = Array.isArray(state?.contacts) ? state.contacts : [];
  const contactById = new Map(
    contacts.map((contact) => [String(contact?.id), contact]),
  );
  const paidByDebt = paymentsByDebtAt(pays, asOf);
  let overdueAmount = 0;
  let overdueCount = 0;
  let openAmount = 0;
  let openCount = 0;
  const asOfDate = dateOf(asOf);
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
      Math.round((asOfDate - dateOf(reference)) / 86400000),
    );
    const bucket = rows.find(
      (row) => age >= row.label.min &&
        (row.label.max == null || age <= row.label.max),
    );
    if (bucket) {
      const contact = contactById.get(String(debt.c));
      bucket.count += 1;
      bucket.amount += balance;
      bucket.customers.add(String(debt.c));
      bucket.items.push({
        debtId: debt.id,
        customerId: debt.c,
        customer: String(contact?.n || ""),
        phone: String(contact?.ph || ""),
        description: String(debt.desc || ""),
        due: dateKeyOf(debt.due),
        created,
        age,
        amount: round(balance),
      });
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
      items: row.items.sort(
        (left, right) =>
          right.amount - left.amount ||
          left.customer.localeCompare(right.customer),
      ),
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
    points.push({
      start: clippedStart,
      end: clippedEnd,
      key: pointStart,
      label: pointStart,
      unit,
      newDebtTotal: 0,
      newDebtCount: 0,
      paymentReductionTotal: 0,
      paymentIncreaseTotal: 0,
      paymentCount: 0,
      closing: 0,
      activeDates: new Set(),
    });
  }
  if (!points.length) return [];

  const pointIndexFor = (date) => {
    let low = 0;
    let high = points.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const point = points[middle];
      if (date < point.start) high = middle - 1;
      else if (date > point.end) low = middle + 1;
      else return middle;
    }
    return -1;
  };

  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const debtById = new Map(debts.map((debt) => [String(debt?.id), debt]));
  const paymentsByDebt = new Map();
  for (const payment of pays) {
    const date = paymentDate(payment);
    if (!date) continue;
    const key = String(payment?.d);
    const list = paymentsByDebt.get(key);
    if (list) list.push({ date, amount: num(payment.a) });
    else paymentsByDebt.set(key, [{ date, amount: num(payment.a) }]);
  }
  for (const list of paymentsByDebt.values())
    list.sort((left, right) => left.date.localeCompare(right.date));

  for (const debt of debts) {
    if (debtSide(debt) !== side) continue;
    const created = dateKeyOf(debt.di);
    if (!created) continue;
    const writeOff = debtWriteOffDate(debt);
    if (
      created >= start &&
      created <= end &&
      (!writeOff || writeOff > end)
    ) {
      const index = pointIndexFor(created);
      if (index >= 0) {
        const point = points[index];
        point.newDebtTotal += Math.abs(num(debt.ao));
        point.newDebtCount += 1;
        point.activeDates.add(created);
      }
    }
    const payments = paymentsByDebt.get(String(debt?.id)) || [];
    const amount = num(debt.ao);
    let paid = 0;
    let paymentIndex = 0;
    for (const point of points) {
      if (created > point.end) continue;
      while (
        paymentIndex < payments.length &&
        payments[paymentIndex].date <= point.end
      ) {
        paid += payments[paymentIndex].amount;
        paymentIndex += 1;
      }
      const writtenOff = writeOff && writeOff <= point.end;
      point.closing += writtenOff ? 0 : Math.max(0, amount + paid);
    }
  }

  for (const payment of pays) {
    const debt = debtById.get(String(payment?.d));
    if (!debt || debtSide(debt) !== side) continue;
    const date = paymentDate(payment);
    if (!date || date < start || date > end) continue;
    const index = pointIndexFor(date);
    if (index < 0) continue;
    const point = points[index];
    const amount = num(payment.a);
    point.paymentReductionTotal += Math.max(0, -amount);
    point.paymentIncreaseTotal += Math.max(0, amount);
    point.paymentCount += 1;
    point.activeDates.add(date);
  }

  return points.map((point) => ({
    start: point.start,
    end: point.end,
    key: point.key,
    label: point.label,
    unit: point.unit,
    additions: round(point.newDebtTotal + point.paymentIncreaseTotal),
    reductions: round(point.paymentReductionTotal),
    newDebts: round(point.newDebtTotal),
    payments: round(point.paymentReductionTotal),
    operations: point.newDebtCount + point.paymentCount,
    closing: round(point.closing),
    active: point.activeDates.size,
  }));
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
        lastActivity: "",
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
    const writeOff = debtWriteOffDate(debt);
    if (created && created <= end && (!writeOff || writeOff > end)) {
      if (!row.lastActivity || created > row.lastActivity)
        row.lastActivity = created;
    }
    if (
      created &&
      created >= start &&
      created <= end &&
      (!writeOff || writeOff > end)
    ) {
      const amount = Math.abs(num(debt.ao));
      if (amount < 0.005) continue;
      row.newDebts += amount;
      row.activity += amount;
      row.operations += 1;
    }
  }
  for (const payment of pays) {
    const debt = debtById.get(String(payment?.d));
    if (!debt || debtSide(debt) !== side) continue;
    const date = paymentDate(payment);
    if (!date || date > end) continue;
    const row = rowFor(debt);
    if (!row.lastActivity || date > row.lastActivity)
      row.lastActivity = date;
    if (date < start) continue;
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
