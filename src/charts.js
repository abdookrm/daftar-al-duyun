const DAY = 24 * 60 * 60 * 1000;

const pad = (value) => String(value).padStart(2, "0");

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

const dateKey = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const endOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const endOfMonth = (date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

const aggregate = (debts, pays, points) => {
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
  const paymentsByDebt = new Map();
  for (const pay of pays || []) {
    const date = parseDate(pay.dt);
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
        point.future || (start && start > point.end) ? 0 : amount + paid;
      if (debt.debtor) point.to += value;
      else point.by += value;
    }
  }

  for (const debt of debts || []) {
    const start = parseDate(debt.di);
    if (!start) continue;
    const amount = Number(debt.ao) || 0;
    for (const point of result) {
      if (point.future || start < point.start || start > point.end) continue;
      if (debt.debtor) point.newTo += amount;
      else point.newBy += amount;
      point.debtCount += 1;
    }
  }

  for (const pay of pays || []) {
    const date = parseDate(pay.dt);
    const amount = Number(pay.a) || 0;
    if (!date || !amount) continue;
    for (const point of result) {
      if (point.future || date < point.start || date > point.end) continue;
      if (amount > 0) point.payIn += amount;
      else point.payOut += Math.abs(amount);
      point.payCount += 1;
    }
  }

  return result.map((point) => {
    const total = Math.abs(point.to) + Math.abs(point.by);
    const cashIn = point.newBy + point.payIn;
    const cashOut = point.newTo + point.payOut;
    return {
      ...point,
      total,
      cashIn,
      cashOut,
      netFlow: cashIn - cashOut,
      volume: cashIn + cashOut,
      txCount: point.debtCount + point.payCount,
      toPct: total ? Math.round((Math.abs(point.to) / total) * 100) : 0,
      byPct: total ? Math.round((Math.abs(point.by) / total) * 100) : 0,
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
  return aggregate(debts, pays, points);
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
  return aggregate(debts, pays, points);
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
  return aggregate(debts, pays, points);
};

export const buildMonthWeekSeries = (debts, pays, endDate = new Date()) => {
  const daily = buildMonthSeries(debts, pays, endDate);
  const weeks = [];
  for (let index = 0; index < daily.length; index += 7) {
    const chunk = daily.slice(index, index + 7);
    const last = chunk[chunk.length - 1];
    const first = chunk[0];
    const lastActive = [...chunk].reverse().find((point) => !point.future) || first;
    const sum = (key) => chunk.reduce((total, point) => total + point[key], 0);
    const total = Math.abs(lastActive.to) + Math.abs(lastActive.by);
    weeks.push({
      start: first.start,
      end: last.end,
      date: lastActive.date,
      label: `${first.label}-${last.label}`,
      weekday: first.weekday,
      to: lastActive.to,
      by: lastActive.by,
      newTo: sum("newTo"),
      newBy: sum("newBy"),
      payIn: sum("payIn"),
      payOut: sum("payOut"),
      debtCount: sum("debtCount"),
      payCount: sum("payCount"),
      cashIn: sum("cashIn"),
      cashOut: sum("cashOut"),
      netFlow: sum("netFlow"),
      volume: sum("volume"),
      txCount: sum("txCount"),
      total,
      toPct: total ? Math.round((Math.abs(lastActive.to) / total) * 100) : 0,
      byPct: total ? Math.round((Math.abs(lastActive.by) / total) * 100) : 0,
      current: endDate >= first.start && endDate <= last.end,
      future: chunk.every((point) => point.future),
    });
  }
  return weeks;
};

export const buildMonthlySeries = (
  debts,
  pays,
  months,
  endDate = new Date(),
  labels,
) => {
  const points = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const monthStart = new Date(
      endDate.getFullYear(),
      endDate.getMonth() - offset,
      1,
    );
    points.push({
      start: new Date(monthStart.getFullYear(), monthStart.getMonth(), 1),
      end: endOfMonth(monthStart),
      date: dateKey(monthStart),
      label: labels?.[monthStart.getMonth()] || String(monthStart.getMonth() + 1),
      month: monthStart.getMonth(),
      year: monthStart.getFullYear(),
      future: monthStart > endDate,
    });
  }
  return aggregate(debts, pays, points);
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
    points.push({
      start: new Date(monthStart.getFullYear(), monthStart.getMonth(), 1),
      end: endOfMonth(monthStart),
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
