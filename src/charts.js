const DAY = 24 * 60 * 60 * 1000;

const parseDate = (value) => {
  const parts = String(value || "")
    .split("-")
    .map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
};

const endOfDay = (date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

const endOfMonth = (date) =>
  new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

const balanceAt = (debt, pays, end) => {
  const start = debt.di ? parseDate(debt.di) : null;
  if (start && start > end) return 0;
  let balance = Number(debt.ao) || 0;
  for (const pay of pays) {
    if (pay.d !== debt.id) continue;
    const date = parseDate(pay.dt);
    if (date && date <= end) balance += Number(pay.a) || 0;
  }
  return balance;
};

const point = (debts, pays, end, label) => {
  let to = 0;
  let by = 0;
  for (const debt of debts) {
    const balance = balanceAt(debt, pays, end);
    if (debt.debtor) to += balance;
    else by += balance;
  }
  return { label, to, by };
};

export const buildDailySeries = (debts, pays, days, endDate = new Date()) => {
  const points = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = new Date(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate() - offset,
    );
    points.push(point(debts, pays, endOfDay(date), String(date.getDate())));
  }
  return points;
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
    points.push(
      point(
        debts,
        pays,
        endOfMonth(monthStart),
        labels?.[monthStart.getMonth()] || String(monthStart.getMonth() + 1),
      ),
    );
  }
  return points;
};

export const daysUntil = (value, from = new Date()) => {
  const date = parseDate(value);
  if (!date) return null;
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((date - start) / DAY);
};
