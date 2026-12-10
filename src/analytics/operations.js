import {
  dateKeyOf,
  num,
  round,
} from "./dates.js";


export const debtSide = (debt) => (debt?.debtor ? "to" : "by");

export const paymentDate = (payment) =>
  dateKeyOf(payment?.dt) || dateKeyOf(payment?.at);

export const paymentReduction = (side, amount) => Math.max(0, -amount);

export const paymentIncrease = (side, amount) => Math.max(0, amount);

export const median = (values) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};

export const pct = (part, whole) => (whole > 0 ? round((part / whole) * 100, 1) : 0);

export const compare = (current, previous) => {
  const delta = current - previous;
  return {
    previous: round(previous),
    current: round(current),
    delta: round(delta),
    pct: previous > 0 ? round((delta / previous) * 100, 1) : null,
  };
};

export const paymentsByDebtAt = (pays, cutoff) => {
  const byDebt = new Map();
  for (const payment of pays) {
    const date = paymentDate(payment);
    if (!date || date > cutoff) continue;
    const key = String(payment?.d);
    byDebt.set(key, (byDebt.get(key) || 0) + num(payment.a));
  }
  return byDebt;
};

export const debtBalanceAt = (debt, paid, cutoff) => {
  const created = dateKeyOf(debt?.di);
  if (!created || created > cutoff) return 0;
  return Math.max(0, num(debt?.ao) + paid);
};

export const sideBalanceAt = (state, side, cutoff) => {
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

export const operationsForSide = (state, side, start, end) => {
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

export const amountBuckets = (operations) => {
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

export const frequencyBuckets = (customers) => {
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
