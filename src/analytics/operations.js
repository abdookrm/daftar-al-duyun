import {
  dateKeyOf,
  num,
  round,
} from "./dates.js";


export const debtSide = (debt) => (debt?.debtor ? "to" : "by");

export const paymentDate = (payment) =>
  dateKeyOf(payment?.dt) || dateKeyOf(payment?.at);

export const debtWriteOffDate = (debt) => dateKeyOf(debt?.writeOff?.date);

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

export const debtAmountAtWriteOff = (debt, pays) => {
  const writeOff = debtWriteOffDate(debt);
  if (!writeOff) return 0;
  let balance = num(debt?.ao);
  for (const payment of Array.isArray(pays) ? pays : []) {
    if (String(payment?.d) !== String(debt?.id)) continue;
    const date = paymentDate(payment);
    if (date && date <= writeOff) balance += num(payment.a);
  }
  return Math.max(0, balance);
};

export const debtBalanceAt = (debt, paid, cutoff) => {
  const created = dateKeyOf(debt?.di);
  if (!created || created > cutoff) return 0;
  const writeOff = debtWriteOffDate(debt);
  if (writeOff && writeOff <= cutoff) return 0;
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
  let writtenOffTotal = 0;
  let writtenOffCount = 0;
  let writtenOffReduction = 0;
  let writtenOffNewPrincipal = 0;
  let zeroDebtCount = 0;
  let paymentReductionTotal = 0;
  let paymentIncreaseTotal = 0;
  let paymentCount = 0;
  const activeDates = new Set();
  const customers = new Set();

  for (const debt of debts) {
    if (debtSide(debt) !== side) continue;
    const writeOff = debtWriteOffDate(debt);
    if (!writeOff || writeOff < start || writeOff > end) continue;
    const amount = debtAmountAtWriteOff(debt, pays);
    writtenOffTotal += amount;
    writtenOffCount += 1;
    const created = dateKeyOf(debt.di);
    if (created && created < start) writtenOffReduction += amount;
    else if (created && created <= end)
      writtenOffNewPrincipal += Math.abs(num(debt.ao));
  }

  for (const debt of debts) {
    if (debtSide(debt) !== side) continue;
    const created = dateKeyOf(debt.di);
    if (!created || created < start || created > end) continue;
    const contact = contactById.get(String(debt?.c));
    const amount = Math.abs(num(debt.ao));
    const writeOff = debtWriteOffDate(debt);
    if (writeOff && writeOff <= end) continue;
    if (amount < 0.005) {
      zeroDebtCount += 1;
      continue;
    }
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
    writtenOffTotal: round(writtenOffTotal),
    writtenOffCount,
    writtenOffReduction: round(writtenOffReduction),
    writtenOffNewPrincipal: round(writtenOffNewPrincipal),
    zeroDebtCount,
    paymentReductionTotal: round(paymentReductionTotal),
    paymentIncreaseTotal: round(paymentIncreaseTotal),
    paymentCount,
    activeDates,
    customers,
  };
};

const bucketNumber = (value) => {
  const rounded = Math.round(Number(value) || 0);
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

const quantile = (sorted, ratio) => {
  if (!sorted.length) return 0;
  const position = (sorted.length - 1) * ratio;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
};

const bucketLabels = (min, max) => {
  if (max == null)
    return {
      ar: `${bucketNumber(min)} فأكثر`,
      en: `${bucketNumber(min)}+`,
    };
  if (min <= 0)
    return {
      ar: `أقل من ${bucketNumber(max)}`,
      en: `Under ${bucketNumber(max)}`,
    };
  return {
    ar: `${bucketNumber(min)} – ${bucketNumber(max)}`,
    en: `${bucketNumber(min)} – ${bucketNumber(max)}`,
  };
};

export const amountBrackets = (operations) => {
  const amounts = operations
    .map((operation) => Math.abs(Number(operation.amount) || 0))
    .filter((amount) => amount >= 0.005)
    .sort((left, right) => left - right);
  if (!amounts.length) return [];

  const max = amounts[amounts.length - 1];
  const step = Math.max(1, 10 ** Math.max(0, Math.floor(Math.log10(max)) - 1));
  const boundaries = [];
  for (const ratio of [0.2, 0.4, 0.6, 0.8]) {
    let boundary = Math.ceil(quantile(amounts, ratio) / step) * step;
    const previous = boundaries[boundaries.length - 1] || 0;
    if (boundary <= previous) boundary = previous + step;
    boundaries.push(boundary);
  }

  const definitions = [
    { id: "band0", min: 0, max: boundaries[0] },
    { id: "band1", min: boundaries[0], max: boundaries[1] },
    { id: "band2", min: boundaries[1], max: boundaries[2] },
    { id: "band3", min: boundaries[2], max: boundaries[3] },
    { id: "band4", min: boundaries[3], max: null },
  ];
  const grandTotal = amounts.reduce((sum, amount) => sum + amount, 0);
  return definitions.map((bucket) => {
    const rows = operations.filter((operation) => {
      const amount = Math.abs(Number(operation.amount) || 0);
      return (
        amount >= 0.005 &&
        amount >= bucket.min &&
        (bucket.max == null || amount < bucket.max)
      );
    });
    const total = rows.reduce(
      (sum, row) => sum + Math.abs(Number(row.amount) || 0),
      0,
    );
    return {
      id: bucket.id,
      min: bucket.min,
      max: bucket.max,
      label: bucketLabels(bucket.min, bucket.max),
      count: rows.length,
      total: round(total),
      average: rows.length ? round(total / rows.length) : 0,
      share: pct(total, grandTotal),
    };
  });
};

export const amountBuckets = (operations) => amountBrackets(operations);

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
