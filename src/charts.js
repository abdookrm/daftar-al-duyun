import { localDateKey } from "./format.js";

const DAY = 24 * 60 * 60 * 1000;

const parseDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? date
    : null;
};

const dateKey = (date) => localDateKey(date);

const paymentDateKey = (payment) =>
  String(payment?.dt || "").trim() ||
  String(payment?.at || "").slice(0, 10);

const endOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const endOfMonth = (date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

const aggregate = (debts, pays, points, options = {}) => {
  const result = points.map((point) => ({
    ...point,
    to: 0,
    by: 0,
    newTo: 0,
    newBy: 0,
    payIn: 0,
    payOut: 0,
    debtCount: 0,
    payCount: 0,
  }));
  const debtById = new Map(
    (debts || []).map((debt) => [String(debt?.id), debt]),
  );
  const paymentsByDebt = new Map();
  for (const pay of pays || []) {
    const date = parseDate(paymentDateKey(pay));
    const amount = Number(pay.a) || 0;
    if (!date || !amount) continue;
    const list = paymentsByDebt.get(pay.d) || [];
    list.push({ time: date.getTime(), amount });
    paymentsByDebt.set(pay.d, list);
  }
  for (const list of paymentsByDebt.values())
    list.sort((left, right) => left.time - right.time);

  for (const debt of debts || []) {
    const start = parseDate(debt.di);
    const writeOff = parseDate(debt.writeOff?.date);
    const amount = Number(debt.ao) || 0;
    const debtPayments = paymentsByDebt.get(debt.id) || [];
    let paid = 0;
    let index = 0;
    for (const point of result) {
      const end = point.end.getTime();
      while (index < debtPayments.length && debtPayments[index].time <= end) {
        paid += debtPayments[index].amount;
        index += 1;
      }
      const value =
        point.future ||
        (start && start > point.end) ||
        (writeOff && writeOff <= point.end)
          ? 0
          : amount + paid;
      if (debt.debtor) point.to += value;
      else point.by += value;
    }
  }

  for (const debt of debts || []) {
    const start = parseDate(debt.di);
    if (!start) continue;
    const writeOff = parseDate(debt.writeOff?.date);
    const amount = Number(debt.ao) || 0;
    for (const point of result) {
      if (point.future || start < point.start || start > point.end) continue;
      if (writeOff && writeOff <= point.end) continue;
      if (debt.debtor) point.newTo += amount;
      else point.newBy += amount;
      point.debtCount += 1;
    }
  }

  for (const pay of pays || []) {
    const date = parseDate(paymentDateKey(pay));
    const amount = Number(pay.a) || 0;
    const debt = debtById.get(String(pay?.d));
    if (!date || !amount || !debt) continue;
    const toSide = Boolean(debt.debtor);
    for (const point of result) {
      if (point.future || date < point.start || date > point.end) continue;
      if (toSide) {
        if (amount > 0) point.payOut += amount;
        else point.payIn += Math.abs(amount);
      } else if (amount > 0) {
        point.payIn += amount;
      } else {
        point.payOut += Math.abs(amount);
      }
      point.payCount += 1;
    }
  }

  return result.map((point) => {
    const empty = point.debtCount === 0 && point.payCount === 0;
    const to = options.zeroEmpty && empty ? 0 : point.to;
    const by = options.zeroEmpty && empty ? 0 : point.by;
    const total = Math.abs(to) + Math.abs(by);
    const cashIn = point.newBy + point.payIn;
    const cashOut = point.newTo + point.payOut;
    return {
      ...point,
      to,
      by,
      total,
      cashIn,
      cashOut,
      netFlow: cashIn - cashOut,
      volume: cashIn + cashOut,
      txCount: point.debtCount + point.payCount,
      toPct: total ? Math.round((Math.abs(to) / total) * 100) : 0,
      byPct: total ? Math.round((Math.abs(by) / total) * 100) : 0,
    };
  });
};

export const buildDailySeries = (debts, pays, days, endDate = new Date()) => {
  const points = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate() - offset,
    );
    points.push({
      start: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
      end: endOfDay(date),
      date: dateKey(date),
      label: String(date.getDate()),
      weekday: date.getDay(),
    });
  }
  return aggregate(debts, pays, points, { zeroEmpty: true });
};


export const buildWeekSeries = (debts, pays, endDate = new Date()) => {
  const offset = (endDate.getDay() + 1) % 7;
  const start = new Date(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate() - offset,
  );
  const points = [];
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + index,
    );
    const isFuture = date > endDate;
    points.push({
      start: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
      end: isFuture ? new Date(endDate) : endOfDay(date),
      date: dateKey(date),
      label: String(date.getDate()),
      weekday: date.getDay(),
      future: isFuture,
    });
  }
  return aggregate(debts, pays, points, { zeroEmpty: true });
};

export const buildMonthSeries = (debts, pays, endDate = new Date()) => {
  const year = endDate.getFullYear();
  const month = endDate.getMonth();
  const days = new Date(year, month + 1, 0).getDate();
  const points = [];
  for (let day = 1; day <= days; day += 1) {
    const date = new Date(year, month, day);
    points.push({
      start: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
      end: endOfDay(date),
      date: dateKey(date),
      label: String(day),
      weekday: date.getDay(),
      future: date > endDate,
    });
  }
  return aggregate(debts, pays, points, { zeroEmpty: true });
};

export const chartDataRange = (debts, pays) => {
  let min = null;
  let max = null;
  const add = (value) => {
    const date = parseDate(value);
    if (!date) return;
    if (!min || date < min) min = date;
    if (!max || date > max) max = date;
  };
  for (const debt of debts || []) add(debt.di);
  for (const pay of pays || []) add(paymentDateKey(pay));
  return { min, max };
};

const startOfWeek = (date) =>
  new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - ((date.getDay() + 1) % 7),
  );

export const buildChartPeriods = (
  debts,
  pays,
  kind,
  now = new Date(),
) => {
  const { min } = chartDataRange(debts, pays);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const earliestSource = min && min <= today ? min : today;
  const earliest = new Date(
    earliestSource.getFullYear(),
    earliestSource.getMonth(),
    earliestSource.getDate(),
  );
  const latest = today;
  const periods = [];
  if (kind === "week") {
    let cursor = startOfWeek(earliest);
    const last = startOfWeek(latest);
    while (cursor <= last) {
      const start = new Date(cursor);
      const end = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 6,
        23,
        59,
        59,
        999,
      );
      const current = now >= start && now <= end;
      periods.push({
        kind,
        key: dateKey(start),
        start,
        end,
        anchor: current ? now : end,
        current,
      });
      cursor = new Date(
        start.getFullYear(),
        start.getMonth(),
        start.getDate() + 7,
      );
    }
  } else if (kind === "month") {
    let cursor = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
    const last = new Date(latest.getFullYear(), latest.getMonth(), 1);
    while (cursor <= last) {
      const start = new Date(cursor);
      const end = endOfMonth(start);
      const current = now >= start && now <= end;
      periods.push({
        kind,
        key: dateKey(start),
        start,
        end,
        anchor: current ? now : end,
        current,
      });
      cursor = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    }
  } else if (kind === "year") {
    let cursor = new Date(earliest.getFullYear(), 0, 1);
    const last = new Date(latest.getFullYear(), 0, 1);
    while (cursor <= last) {
      const start = new Date(cursor);
      const end = new Date(start.getFullYear(), 11, 31, 23, 59, 59, 999);
      const current = now >= start && now <= end;
      periods.push({
        kind,
        key: dateKey(start),
        start,
        end,
        anchor: current ? now : end,
        current,
      });
      cursor = new Date(start.getFullYear() + 1, 0, 1);
    }
  } else {
    throw new Error("نوع الفترة غير مدعوم.");
  }
  return periods;
};

export const buildYearSeries = (
  debts,
  pays,
  endDate = new Date(),
  labels,
) => {
  const year = endDate.getFullYear();
  const points = [];
  for (let month = 0; month < 12; month += 1) {
    const monthStart = new Date(year, month, 1);
    const monthEnd = endOfMonth(monthStart);
    points.push({
      start: new Date(monthStart.getFullYear(), monthStart.getMonth(), 1),
      end: monthEnd > endDate ? new Date(endDate) : monthEnd,
      date: dateKey(monthStart),
      label: labels?.[month] || String(month + 1),
      month,
      year,
      future: monthStart > endDate,
    });
  }
  return aggregate(debts, pays, points);
};

export const daysUntil = (value, from = new Date()) => {
  const date = parseDate(value);
  if (!date) return null;
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((date - start) / DAY);
};
