import { addDaysKey, dateKeyOf, daysBetween, num, round } from "./dates.js";
import {
  debtBalanceAt,
  debtSide,
  debtWriteOffDate,
  operationsForSide,
  paymentDate,
  paymentsByDebtAt,
  pct,
} from "./operations.js";

const sum = (rows, pick) =>
  rows.reduce((total, row) => total + Math.max(0, num(pick(row))), 0);

export const buildWaterfall = (stats) => {
  const opening = round(stats?.balance?.opening);
  const additions = round(
    stats?.movement?.balanceAdditions ?? stats?.movement?.additions,
  );
  const payments = round(stats?.movement?.reductions);
  const writeOffs = round(stats?.movement?.writtenOffDebts);
  const deductions = round(payments + writeOffs);
  const closing = round(stats?.balance?.closing);
  const expected = round(opening + additions - deductions);
  return {
    opening,
    additions,
    payments,
    writeOffs,
    deductions,
    closing,
    netChange: round(closing - opening),
    expected,
    reconciles: Math.abs(expected - closing) < 0.01,
    steps: [
      { id: "opening", amount: opening, start: 0, end: opening },
      {
        id: "additions",
        amount: additions,
        start: opening,
        end: opening + additions,
      },
      {
        id: "deductions",
        amount: deductions ? -deductions : 0,
        start: opening + additions - deductions,
        end: opening + additions,
      },
      { id: "closing", amount: closing, start: 0, end: closing },
    ],
  };
};

export const emptyConcentration = () => ({
  total: 0,
  customerCount: 0,
  topShare: 0,
  risk: "low",
  top: { id: "top", amount: 0, share: 0, count: 0, name: "", names: [], rows: [] },
  next: { id: "next", amount: 0, share: 0, count: 0, name: "", names: [], rows: [] },
  rest: { id: "rest", amount: 0, share: 0, count: 0, name: "", names: [], rows: [] },
  segments: [],
});

export const buildConcentration = (customers) => {
  const rows = (Array.isArray(customers) ? customers : [])
    .map((row) => ({
      ...row,
      balance: Math.max(0, num(row.balance)),
    }))
    .filter((row) => row.balance >= 0.005)
    .sort(
      (left, right) =>
        right.balance - left.balance ||
        String(left.name || "").localeCompare(String(right.name || "")),
    );
  const total = round(sum(rows, (row) => row.balance));
  const segment = (id, segmentRows) => {
    const amount = round(sum(segmentRows, (row) => row.balance));
    return {
      id,
      amount,
      share: pct(amount, total),
      count: segmentRows.length,
      name: String(segmentRows[0]?.name || ""),
      names: segmentRows.map((row) => String(row.name || "")),
      rows: segmentRows,
    };
  };
  const top = segment("top", rows.slice(0, 1));
  const next = segment("next", rows.slice(1, 3));
  const rest = segment("rest", rows.slice(3));
  const topShare = top.share;
  return {
    total,
    customerCount: rows.length,
    topShare,
    risk: topShare > 50 ? "high" : topShare >= 25 ? "medium" : "low",
    top,
    next,
    rest,
    segments: [top, next, rest],
  };
};

export const emptyHeatmap = (days = 84) => ({
  days: [],
  totalCount: 0,
  totalAmount: 0,
  activeDays: 0,
  maxAmount: 0,
  maxCount: 0,
  windowDays: days,
});

export const buildHeatmap = (state, side, end, days = 84) => {
  const endKey = dateKeyOf(end);
  const windowDays = Math.max(1, Math.min(365, Math.round(num(days) || 84)));
  if (!endKey) return emptyHeatmap(windowDays);
  const startKey = addDaysKey(endKey, -(windowDays - 1));
  const buckets = new Map();
  for (let offset = 0; offset < windowDays; offset += 1) {
    const key = addDaysKey(startKey, offset);
    buckets.set(key, { date: key, count: 0, amount: 0 });
  }
  const sides = side === "all" ? ["to", "by"] : [side];
  for (const currentSide of sides) {
    const operations = operationsForSide(
      state,
      currentSide,
      startKey,
      endKey,
    ).operations;
    for (const operation of operations) {
      const bucket = buckets.get(operation.date);
      if (!bucket) continue;
      bucket.count += 1;
      bucket.amount += Math.abs(num(operation.amount));
    }
  }
  const result = [...buckets.values()];
  const maxAmount = Math.max(0, ...result.map((day) => day.amount));
  const maxCount = Math.max(0, ...result.map((day) => day.count));
  return {
    days: result.map((day) => {
      const intensity = maxAmount
        ? day.amount / maxAmount
        : maxCount
          ? day.count / maxCount
          : 0;
      return {
        ...day,
        amount: round(day.amount),
        level: day.count ? Math.max(1, Math.min(4, Math.ceil(intensity * 4))) : 0,
      };
    }),
    totalCount: result.reduce((total, day) => total + day.count, 0),
    totalAmount: round(result.reduce((total, day) => total + day.amount, 0)),
    activeDays: result.filter((day) => day.count > 0).length,
    maxAmount: round(maxAmount),
    maxCount,
    windowDays,
  };
};

export const buildClosure = (state, side, todayKey) => {
  const debts = (Array.isArray(state?.debts) ? state.debts : []).filter(
    (debt) => debtSide(debt) === side,
  );
  const paidByDebt = paymentsByDebtAt(state?.pays, todayKey);
  let settled = 0;
  let writtenOff = 0;
  let open = 0;
  for (const debt of debts) {
    const writeOff = debtWriteOffDate(debt);
    if (writeOff && writeOff <= todayKey) {
      writtenOff += 1;
      continue;
    }
    const balance = debtBalanceAt(
      debt,
      paidByDebt.get(String(debt.id)) || 0,
      todayKey,
    );
    if (debt.settled || balance < 0.005) settled += 1;
    else open += 1;
  }
  const total = debts.length;
  const closed = settled + writtenOff;
  return {
    total,
    settled,
    writtenOff,
    open,
    closed,
    closedPct: pct(closed, total),
    writtenOffPct: pct(writtenOff, total),
    openPct: pct(open, total),
  };
};

export const buildCoverage = (combined, liquidity) => {
  const cash = Math.max(0, num(liquidity));
  const to = Math.max(0, num(combined?.to));
  const by = Math.max(0, num(combined?.by));
  return {
    liquidity: round(cash),
    to: round(to),
    by: round(by),
    coverage: cash > 0 && by > 0 ? pct(cash, by) : null,
    covered: cash > 0 && cash >= by,
    comprehensive: round(cash + to - by),
    hasLiquidity: cash > 0,
  };
};

export const buildExecutiveBrief = ({
  side,
  balance,
  movement,
  rates,
  customers,
  todayKey,
}) => {
  const rows = Array.isArray(customers) ? customers : [];
  const opening = num(balance?.opening);
  const closing = num(balance?.closing);
  const change = round(closing - opening);
  const calendarDays = Math.max(0, num(rates?.calendarDays));
  const reductions = Math.max(0, num(movement?.reductions));
  const dailyCollection = calendarDays ? reductions / calendarDays : 0;
  const collectionDays =
    closing > 0 && dailyCollection > 0.005
      ? round(closing / dailyCollection, 1)
      : null;
  const stagnantCustomers = rows.filter(
    (row) =>
      num(row.balance) > 0.005 &&
      row.lastActivity &&
      daysBetween(row.lastActivity, todayKey) - 1 > 30,
  );
  const stagnantAmount = round(
    stagnantCustomers.reduce((total, row) => total + num(row.balance), 0),
  );
  const positive = rows
    .map((row) => ({ ...row, balance: Math.max(0, num(row.balance)) }))
    .filter((row) => row.balance >= 0.005)
    .sort((left, right) => right.balance - left.balance);
  const positiveTotal = round(
    positive.reduce((total, row) => total + row.balance, 0),
  );
  const top3 = positive.slice(0, 3);
  const top3Amount = round(
    top3.reduce((total, row) => total + row.balance, 0),
  );
  const excessRows = rows.filter((row) => num(row.balance) < -0.005);
  const excessAmount = round(
    excessRows.reduce((total, row) => total + Math.abs(num(row.balance)), 0),
  );
  return {
    side,
    change,
    changePct: opening > 0 ? pct(change, opening) : null,
    collectionDays,
    dailyCollection: round(dailyCollection),
    paid: round(reductions),
    newObligations: round(movement?.newDebts),
    stagnantCount: stagnantCustomers.length,
    stagnantAmount,
    stagnantCustomers: stagnantCustomers.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      balance: round(row.balance),
      lastActivity: row.lastActivity,
    })),
    top3Amount,
    top3Share: pct(top3Amount, positiveTotal),
    top3Count: top3.length,
    excessCount: excessRows.length,
    excessAmount,
    excessCustomers: excessRows.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      balance: round(row.balance),
    })),
  };
};

export const buildContactBehavior = (state, contactId) => {
  const debts = (Array.isArray(state?.debts) ? state.debts : []).filter(
    (debt) => String(debt?.c) === String(contactId),
  );
  const debtIds = new Set(debts.map((debt) => String(debt.id)));
  const pays = (Array.isArray(state?.pays) ? state.pays : []).filter((pay) =>
    debtIds.has(String(pay?.d)),
  );
  const eventDates = new Set();
  for (const debt of debts) {
    const created = dateKeyOf(debt.di);
    if (created) eventDates.add(created);
  }
  for (const pay of pays) {
    const date = paymentDate(pay);
    if (date) eventDates.add(date);
  }
  const dates = [...eventDates].sort();
  let peakBalance = 0;
  let peakDate = "";
  for (const date of dates) {
    const paidByDebt = paymentsByDebtAt(pays, date);
    let net = 0;
    for (const debt of debts) {
      const value = debtBalanceAt(
        debt,
        paidByDebt.get(String(debt.id)) || 0,
        date,
      );
      net += debt.debtor ? value : -value;
    }
    if (Math.abs(net) > peakBalance) {
      peakBalance = Math.abs(net);
      peakDate = date;
    }
  }
  const paymentDates = [...new Set(pays.map(paymentDate).filter(Boolean))].sort();
  let averagePaymentInterval = null;
  if (paymentDates.length > 1) {
    let total = 0;
    for (let index = 1; index < paymentDates.length; index += 1)
      total += daysBetween(paymentDates[index - 1], paymentDates[index]) - 1;
    averagePaymentInterval = round(total / (paymentDates.length - 1), 1);
  }
  return {
    peakBalance: round(peakBalance),
    peakDate,
    averagePaymentInterval,
    paymentCount: pays.length,
    debtCount: debts.length,
    operations: debts.length + pays.length,
  };
};
