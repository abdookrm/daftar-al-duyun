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
  const result = points.map((point) => ({ ...point, to: 0, by: 0 }));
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
    const payments = paymentsByDebt.get(debt.id) || [];
    const amount = Number(debt.ao) || 0;
    let paid = 0;
    let index = 0;
    for (const point of result) {
      const end = point.end.getTime();
      while (index < payments.length && payments[index].time <= end) {
        paid += payments[index].amount;
        index += 1;
      }
      const value = start && start > point.end ? 0 : amount + paid;
      if (debt.debtor) point.to += value;
      else point.by += value;
    }
  }

  return result.map((point) => {
    const total = Math.abs(point.to) + Math.abs(point.by);
    return {
      ...point,
      total,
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
      end: endOfDay(date),
      date: dateKey(date),
      label: String(day),
      weekday: date.getDay(),
    });
  }
  return aggregate(debts, pays, points);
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
      end: endOfMonth(monthStart),
      date: dateKey(monthStart),
      label: labels?.[monthStart.getMonth()] || String(monthStart.getMonth() + 1),
      month: monthStart.getMonth(),
      year: monthStart.getFullYear(),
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
      end: endOfMonth(monthStart),
      date: dateKey(monthStart),
      label: labels?.[month] || String(month + 1),
      month,
      year,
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
