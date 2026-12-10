import { currencyOf, formatAmount, localDateKey } from "../format.js";

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const datePart = (value) => {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value || ""));
  return match ? match[1] : "";
};

const paymentDate = (payment) =>
  datePart(payment?.dt) || datePart(payment?.at);

const debtDate = (debt) => datePart(debt?.di);

const debtSide = (debt) => (debt?.debtor ? "to" : "by");

const sideMatches = (side, debt) =>
  side === "all" || debtSide(debt) === side;

export const monthKeyOf = (date = new Date()) => {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return localDateKey().slice(0, 7);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}`;
};

export const shiftMonthKey = (key, delta) => {
  const [year, month] = String(key || "")
    .split("-")
    .map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return monthKeyOf(date);
};

export const monthBounds = (key) => {
  const [year, month] = String(key || "")
    .split("-")
    .map(Number);
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  return {
    start: localDateKey(start),
    end: localDateKey(end),
    startDate: start,
    endDate: end,
  };
};

const dayBefore = (key) => {
  const date = new Date(`${key}T00:00:00`);
  date.setDate(date.getDate() - 1);
  return localDateKey(date);
};

export const monthLabel = (key, lang) => {
  const [year, month] = String(key || "")
    .split("-")
    .map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(
    lang === "ar" ? "ar" : "en",
    { month: "long", year: "numeric" },
  );
};

const dayLabel = (key, lang) => {
  const [year, month, day] = String(key || "")
    .split("-")
    .map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString(lang === "ar" ? "ar" : "en", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

export const periodLabel = (period, range, lang) => {
  if (period === "day") return dayLabel(range.start, lang);
  if (period === "week")
    return `${dayLabel(range.start, lang)} — ${dayLabel(range.end, lang)}`;
  if (period === "year") return String(range.start).slice(0, 4);
  return monthLabel(range.start, lang);
};

const debtContact = (state, debt) =>
  (state?.contacts || []).find(
    (contact) => Number(contact.id) === Number(debt?.c),
  ) || null;

const debtTitle = (debt, lang) =>
  debt?.desc || (lang === "ar" ? "حساب بدون وصف" : "Account without description");

const paymentTitle = (payment, lang) =>
  payment?.n ||
  payment?.r ||
  (lang === "ar" ? "دفعة بدون وصف" : "Payment without description");

export const buildRangeReport = (
  state,
  range,
  {
    lang = "ar",
    topLimit = 7,
    period = "month",
    label = "",
    month = "",
    side = "all",
  } = {},
) => {
  const { start, end } = range;
  const asOf = range.asOf || end;
  const sideFilter = side === "to" || side === "by" ? side : "all";
  const before = dayBefore(start);
  const debts = Array.isArray(state?.debts) ? state.debts : [];
  const pays = Array.isArray(state?.pays) ? state.pays : [];
  const contacts = Array.isArray(state?.contacts) ? state.contacts : [];
  const currency = currencyOf(state);
  const debtById = new Map(debts.map((debt) => [String(debt.id), debt]));
  const paymentsByDebt = new Map();
  for (const payment of pays) {
    const date = paymentDate(payment);
    if (!date) continue;
    const key = String(payment.d);
    const list = paymentsByDebt.get(key) || [];
    list.push({ date, amount: num(payment.a), payment });
    paymentsByDebt.set(key, list);
  }
  for (const list of paymentsByDebt.values())
    list.sort((left, right) => left.date.localeCompare(right.date));

  const rawBalanceAt = (debt, cutoff) => {
    const created = debtDate(debt);
    if (!created || created > cutoff) return 0;
    const writeOff = datePart(debt?.writeOff?.date);
    if (writeOff && writeOff <= cutoff) return 0;
    let balance = num(debt.ao);
    for (const payment of paymentsByDebt.get(String(debt.id)) || []) {
      if (payment.date <= cutoff) balance += payment.amount;
    }
    return Math.max(0, balance);
  };

  const writeOffAmount = (debt) => {
    const writeOff = datePart(debt?.writeOff?.date);
    if (!writeOff) return 0;
    let balance = num(debt.ao);
    for (const payment of paymentsByDebt.get(String(debt.id)) || []) {
      if (payment.date <= writeOff) balance += payment.amount;
    }
    return Math.max(0, balance);
  };

  const signedBalanceAt = (debt, cutoff) => {
    const balance = rawBalanceAt(debt, cutoff);
    return debt.debtor ? balance : -balance;
  };

  const netAt = (cutoff) =>
    debts.reduce((sum, debt) => {
      if (!sideMatches(sideFilter, debt)) return sum;
      return (
        sum +
        (sideFilter === "all"
          ? signedBalanceAt(debt, cutoff)
          : rawBalanceAt(debt, cutoff))
      );
    }, 0);

  const netChange = netAt(asOf) - netAt(before);
  const newDebtRows = [];
  let newDebtsTotal = 0;
  let newDebtsToMe = 0;
  let newDebtsByMe = 0;
  let newDebtsNet = 0;
  let writtenOffTotal = 0;
  let writtenOffCount = 0;
  let zeroDebtCount = 0;
  for (const debt of debts) {
    if (!sideMatches(sideFilter, debt)) continue;
    const writeOff = datePart(debt?.writeOff?.date);
    if (!writeOff || writeOff < start || writeOff > asOf) continue;
    writtenOffTotal += writeOffAmount(debt);
    writtenOffCount += 1;
  }

  for (const debt of debts) {
    if (!sideMatches(sideFilter, debt)) continue;
    const created = debtDate(debt);
    if (!created || created < start || created > asOf) continue;
    const amount = Math.abs(num(debt.ao));
    const writeOff = datePart(debt?.writeOff?.date);
    if (writeOff && writeOff <= asOf) continue;
    if (amount < 0.005) {
      zeroDebtCount += 1;
      continue;
    }
    const signed =
      sideFilter === "all" ? (debt.debtor ? amount : -amount) : amount;
    newDebtsTotal += amount;
    if (debt.debtor) newDebtsToMe += amount;
    else newDebtsByMe += amount;
    newDebtsNet += signed;
    const contact = debtContact(state, debt);
    newDebtRows.push({
      date: created,
      contact: contact?.n || "",
      phone: contact?.ph || "",
      description: debtTitle(debt, lang),
      amount,
      signed,
      debtor: Boolean(debt.debtor),
    });
  }

  const paymentRows = [];
  let paymentsTotal = 0;
  let paymentsNetEffect = 0;
  let paymentsIn = 0;
  let paymentsOut = 0;
  for (const payment of pays) {
    const date = paymentDate(payment);
    if (!date || date < start || date > asOf) continue;
    const debt = debtById.get(String(payment.d));
    if (!debt || !sideMatches(sideFilter, debt)) continue;
    const amount = Math.abs(num(payment.a));
    const effect =
      sideFilter === "all"
        ? debt.debtor
          ? num(payment.a)
          : -num(payment.a)
        : sideFilter === "to"
          ? num(payment.a)
          : -num(payment.a);
    paymentsTotal += amount;
    paymentsNetEffect += effect;
    if (effect >= 0) paymentsIn += effect;
    else paymentsOut += Math.abs(effect);
    const contact = debtContact(state, debt);
    paymentRows.push({
      date,
      contact: contact?.n || "",
      phone: contact?.ph || "",
      description: paymentTitle(payment, lang),
      amount,
      effect,
      debtor: Boolean(debt.debtor),
    });
  }

  const overdueRows = [];
  let overdueToMe = 0;
  let overdueByMe = 0;
  for (const debt of debts) {
    if (!sideMatches(sideFilter, debt)) continue;
    const due = datePart(debt.due);
    if (!due || due >= asOf) continue;
    const balance = signedBalanceAt(debt, asOf);
    if (Math.abs(balance) < 0.005) continue;
    if (balance > 0) overdueToMe += balance;
    else overdueByMe += Math.abs(balance);
    const contact = debtContact(state, debt);
    overdueRows.push({
      date: due,
      contact: contact?.n || "",
      phone: contact?.ph || "",
      description: debtTitle(debt, lang),
      amount: Math.abs(balance),
      signed: balance,
      debtor: Boolean(debt.debtor),
    });
  }

  const customers = new Map();
  const customerRow = (contact, fallbackId) => {
    const id = contact?.id ?? fallbackId;
    if (!customers.has(String(id))) {
      customers.set(String(id), {
        id,
        name: contact?.n || (lang === "ar" ? "زبون محذوف" : "Deleted customer"),
        phone: contact?.ph || "",
        newDebts: 0,
        payments: 0,
        activity: 0,
        net: 0,
      });
    }
    return customers.get(String(id));
  };
  for (const debt of debts) {
    if (!sideMatches(sideFilter, debt)) continue;
    const writeOff = datePart(debt?.writeOff?.date);
    if (writeOff && writeOff <= asOf) continue;
    const created = debtDate(debt);
    if (!created || created < start || created > asOf) continue;
    const amount = Math.abs(num(debt.ao));
    if (amount < 0.005) continue;
    const contact = debtContact(state, debt);
    const row = customerRow(contact, `debt-${debt.id}`);
    row.newDebts += amount;
    row.activity += amount;
    row.net +=
      sideFilter === "all" ? (debt.debtor ? amount : -amount) : amount;
  }
  for (const payment of pays) {
    const date = paymentDate(payment);
    if (!date || date < start || date > asOf) continue;
    const debt = debtById.get(String(payment.d));
    if (!debt || !sideMatches(sideFilter, debt)) continue;
    const contact = debtContact(state, debt);
    const row = customerRow(contact, `debt-${debt.id}`);
    const amount = Math.abs(num(payment.a));
    row.payments += amount;
    row.activity += amount;
    row.net +=
      sideFilter === "all"
        ? debt.debtor
          ? num(payment.a)
          : -num(payment.a)
        : sideFilter === "to"
          ? num(payment.a)
          : -num(payment.a);
  }
  const topCustomers = [...customers.values()]
    .filter((row) => row.activity > 0)
    .sort((left, right) => right.activity - left.activity)
    .slice(0, Math.max(1, Math.min(30, Number(topLimit) || 7)));

  const monthlyMap = new Map();
  const monthRow = (key) => {
    if (!monthlyMap.has(key)) {
      monthlyMap.set(key, {
        month: key,
        label: monthLabel(key, lang),
        newDebts: 0,
        newDebtsCount: 0,
        payments: 0,
        paymentsCount: 0,
        netChange: 0,
      });
    }
    return monthlyMap.get(key);
  };
  for (const row of newDebtRows) {
    const month = monthRow(row.date.slice(0, 7));
    month.newDebts += row.amount;
    month.newDebtsCount += 1;
    month.netChange += row.signed;
  }
  for (const row of paymentRows) {
    const month = monthRow(row.date.slice(0, 7));
    month.payments += row.amount;
    month.paymentsCount += 1;
    month.netChange += row.effect;
  }
  if (period === "year") {
    const year = start.slice(0, 4);
    const lastMonth = Number(asOf.slice(5, 7)) || 12;
    for (let month = 1; month <= lastMonth; month += 1)
      monthRow(`${year}-${String(month).padStart(2, "0")}`);
  }
  const monthly = [...monthlyMap.values()].sort((left, right) =>
    left.month.localeCompare(right.month),
  );

  return {
    period,
    month,
    label,
    start,
    end,
    asOf,
    currency,
    side: sideFilter,
    topLimit,
    counts: {
      contacts: contacts.length,
      newDebts: newDebtRows.length,
      payments: paymentRows.length,
      overdue: overdueRows.length,
    },
    newDebts: {
      total: newDebtsTotal,
      toMe: newDebtsToMe,
      byMe: newDebtsByMe,
      net: newDebtsNet,
      count: newDebtRows.length,
      writtenOffTotal,
      writtenOffCount,
      zeroDebtCount,
      rows: newDebtRows,
    },
    payments: {
      total: paymentsTotal,
      netEffect: paymentsNetEffect,
      in: paymentsIn,
      out: paymentsOut,
      count: paymentRows.length,
      rows: paymentRows,
    },
    netChange,
    overdue: {
      total: overdueToMe + overdueByMe,
      toMe: overdueToMe,
      byMe: overdueByMe,
      count: overdueRows.length,
      rows: overdueRows,
    },
    topCustomers,
    monthly,
  };
};
