import { currencyOf, formatAmount, localDateKey } from "./format.js";
import { buildAnalytics, rangeForPeriod } from "./analytics-core.js";

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const datePart = (value) => {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value || ""));
  return match ? match[1] : "";
};

const paymentDate = (payment) =>
  datePart(payment?.dt) || datePart(payment?.at);

const debtDate = (debt) => datePart(debt?.di);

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

const monthLabel = (key, lang) => {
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

const periodLabel = (period, range, lang) => {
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

const buildRangeReport = (
  state,
  range,
  { lang = "ar", topLimit = 7, period = "month", label = "", month = "" } = {},
) => {
  const { start, end } = range;
  const asOf = range.asOf || end;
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

  const signedBalanceAt = (debt, cutoff) => {
    const created = debtDate(debt);
    if (!created || created > cutoff) return 0;
    let balance = num(debt.ao);
    for (const payment of paymentsByDebt.get(String(debt.id)) || []) {
      if (payment.date <= cutoff) balance += payment.amount;
    }
    return debt.debtor ? balance : -balance;
  };

  const netAt = (cutoff) =>
    debts.reduce((sum, debt) => sum + signedBalanceAt(debt, cutoff), 0);

  const netChange = netAt(asOf) - netAt(before);
  const newDebtRows = [];
  let newDebtsTotal = 0;
  let newDebtsToMe = 0;
  let newDebtsByMe = 0;
  let newDebtsNet = 0;
  for (const debt of debts) {
    const created = debtDate(debt);
    if (!created || created < start || created > asOf) continue;
    const amount = Math.abs(num(debt.ao));
    const signed = debt.debtor ? amount : -amount;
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
    if (!debt) continue;
    const amount = Math.abs(num(payment.a));
    const effect = debt.debtor ? num(payment.a) : -num(payment.a);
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
    const created = debtDate(debt);
    if (!created || created < start || created > asOf) continue;
    const contact = debtContact(state, debt);
    const row = customerRow(contact, `debt-${debt.id}`);
    const amount = Math.abs(num(debt.ao));
    row.newDebts += amount;
    row.activity += amount;
    row.net += debt.debtor ? amount : -amount;
  }
  for (const payment of pays) {
    const date = paymentDate(payment);
    if (!date || date < start || date > asOf) continue;
    const debt = debtById.get(String(payment.d));
    if (!debt) continue;
    const contact = debtContact(state, debt);
    const row = customerRow(contact, `debt-${debt.id}`);
    const amount = Math.abs(num(payment.a));
    row.payments += amount;
    row.activity += amount;
    row.net += debt.debtor ? num(payment.a) : -num(payment.a);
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

export function buildMonthlyReport(
  state,
  key,
  { lang = "ar", today = localDateKey(), topLimit = 5 } = {},
) {
  const month = String(key || monthKeyOf()).slice(0, 7);
  const bounds = monthBounds(month);
  const currentMonth = monthKeyOf(today);
  const asOf = month === currentMonth ? datePart(today) : bounds.end;
  return buildRangeReport(
    state,
    { start: bounds.start, end: bounds.end, asOf },
    {
      lang,
      topLimit,
      period: "month",
      label: monthLabel(month, lang),
      month,
    },
  );
}

export function buildPeriodReport(
  state,
  {
    period = "month",
    anchor = localDateKey(),
    lang = "ar",
    topLimit = 7,
    today = localDateKey(),
  } = {},
) {
  const safePeriod = ["day", "week", "month", "year"].includes(period)
    ? period
    : "month";
  const safeToday = datePart(today) || localDateKey();
  const safeAnchor = datePart(anchor) || safeToday;
  const range = rangeForPeriod(safePeriod, safeAnchor, safeToday);
  const asOf = range.end;
  const report = buildRangeReport(
    state,
    { start: range.start, end: range.end, asOf },
    {
      lang,
      topLimit,
      period: safePeriod,
      label: periodLabel(safePeriod, range, lang),
    },
  );
  return {
    ...report,
    analytics: buildAnalytics(state, {
      period: safePeriod,
      anchor: safeAnchor,
      lang,
      topLimit,
      today: asOf,
      includeWindows: false,
    }),
  };
}

const reportTitle = (period, ar) => {
  if (period === "day") return ar ? "تقرير يومي" : "Daily report";
  if (period === "week") return ar ? "تقرير أسبوعي" : "Weekly report";
  if (period === "year") return ar ? "تقرير سنوي" : "Yearly report";
  return ar ? "تقرير شهري" : "Monthly report";
};

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  // Prevent spreadsheet formula execution from imported names or descriptions.
  const leading = text.replace(/^[\s\uFEFF\u0000-\u001F]+/, "");
  const safe =
    /^[=+@]/.test(leading) || /^-\D/.test(leading) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const csvRow = (values) => values.map(csvCell).join(",");

export function buildMonthlyReportCsv(report, { lang = "ar" } = {}) {
  const ar = lang === "ar";
  const money = (value) => formatAmount(value, report.currency);
  const labels = ar
    ? {
        title: reportTitle(report.period, true),
        period: "الفترة",
        asOf: "حتى تاريخ",
        currency: "العملة",
        summary: "الملخص",
        newDebts: "ديون جديدة",
        toMe: "لي",
        byMe: "عليّ",
        net: "صافي",
        payments: "مدفوعات",
        netEffect: "صافي أثر المدفوعات",
        netChange: "صافي التغير",
        overdue: "المتأخرات",
        count: "العدد",
        top: "أعلى الزبائن",
        customer: "الزبون",
        phone: "الهاتف",
        activity: "النشاط",
        newDebtDetails: "تفاصيل الديون الجديدة",
        paymentDetails: "تفاصيل المدفوعات",
        date: "التاريخ",
        description: "الوصف",
        amount: "المبلغ",
        direction: "الاتجاه",
        none: "لا توجد بيانات",
      }
    : {
        title: reportTitle(report.period, false),
        period: "Period",
        asOf: "As of",
        currency: "Currency",
        summary: "Summary",
        newDebts: "New debts",
        toMe: "Owed to me",
        byMe: "I owe",
        net: "Net",
        payments: "Payments",
        netEffect: "Payment net effect",
        netChange: "Net change",
        overdue: "Overdue",
        count: "Count",
        top: "Top customers",
        customer: "Customer",
        phone: "Phone",
        activity: "Activity",
        newDebtDetails: "New debt details",
        paymentDetails: "Payment details",
        date: "Date",
        description: "Description",
        amount: "Amount",
        direction: "Direction",
        none: "No data",
      };
  const lines = [];
  lines.push(
    csvRow([
      lang === "ar" ? "دفتر الديون" : "Daftar Al-Duyun",
      labels.title,
      report.label,
    ]),
  );
  lines.push(csvRow([labels.period, `${report.start} - ${report.end}`]));
  lines.push(csvRow([labels.asOf, report.asOf]));
  lines.push(csvRow([labels.currency, report.currency]));
  lines.push("");
  lines.push(csvRow([labels.summary]));
  lines.push(
    csvRow([
      labels.newDebts,
      money(report.newDebts.total),
      labels.toMe,
      money(report.newDebts.toMe),
      labels.byMe,
      money(report.newDebts.byMe),
      labels.count,
      report.newDebts.count,
    ]),
  );
  lines.push(
    csvRow([
      labels.payments,
      money(report.payments.total),
      labels.netEffect,
      money(report.payments.netEffect),
      labels.count,
      report.payments.count,
    ]),
  );
  lines.push(csvRow([labels.netChange, money(report.netChange)]));
  lines.push(
    csvRow([
      labels.overdue,
      money(report.overdue.total),
      labels.toMe,
      money(report.overdue.toMe),
      labels.byMe,
      money(report.overdue.byMe),
      labels.count,
      report.overdue.count,
    ]),
  );
  lines.push("");
  lines.push(csvRow([labels.top]));
  lines.push(
    csvRow([
      labels.customer,
      labels.phone,
      labels.activity,
      labels.newDebts,
      labels.payments,
      labels.net,
    ]),
  );
  if (!report.topCustomers.length) lines.push(csvRow([labels.none]));
  for (const row of report.topCustomers) {
    lines.push(
      csvRow([
        row.name,
        row.phone,
        money(row.activity),
        money(row.newDebts),
        money(row.payments),
        money(row.net),
      ]),
    );
  }
  lines.push("");
  lines.push(csvRow([labels.newDebtDetails]));
  lines.push(
    csvRow([
      labels.date,
      labels.customer,
      labels.phone,
      labels.description,
      labels.amount,
      labels.direction,
    ]),
  );
  if (!report.newDebts.rows.length) lines.push(csvRow([labels.none]));
  for (const row of report.newDebts.rows) {
    lines.push(
      csvRow([
        row.date,
        row.contact,
        row.phone,
        row.description,
        money(row.amount),
        row.debtor ? labels.toMe : labels.byMe,
      ]),
    );
  }
  lines.push("");
  lines.push(csvRow([labels.paymentDetails]));
  lines.push(
    csvRow([
      labels.date,
      labels.customer,
      labels.phone,
      labels.description,
      labels.amount,
      labels.netEffect,
    ]),
  );
  if (!report.payments.rows.length) lines.push(csvRow([labels.none]));
  for (const row of report.payments.rows) {
    lines.push(
      csvRow([
        row.date,
        row.contact,
        row.phone,
        row.description,
        money(row.amount),
        money(row.effect),
      ]),
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

const escapeHtml = (value) =>
  String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function buildMonthlyReportHtml(report, { lang = "ar" } = {}) {
  const ar = lang === "ar";
  const money = (value) => formatAmount(value, report.currency);
  const title = reportTitle(report.period, ar);
  const labels = ar
    ? {
        period: "الفترة",
        asOf: "حتى تاريخ",
        currency: "العملة",
        newDebts: "ديون جديدة",
        payments: "مدفوعات",
        netChange: "صافي التغير",
        overdue: "المتأخرات",
        top: "أعلى الزبائن",
        customer: "الزبون",
        activity: "النشاط",
        newDebtDetails: "تفاصيل الديون الجديدة",
        paymentDetails: "تفاصيل المدفوعات",
        date: "التاريخ",
        description: "الوصف",
        amount: "المبلغ",
        count: "العدد",
        none: "لا توجد بيانات",
        movement: "حركة الرصيد",
        opening: "رصيد البداية",
        additions: "الإضافات",
        reductions: "الخصومات",
        closing: "رصيد النهاية",
        toMe: "لي",
        byMe: "عليّ",
        aging: "أعمار الديون",
        bucket: "الفئة",
        customers: "الزبائن",
        share: "النسبة",
        amountBands: "فئات المبالغ",
        frequency: "فئات التكرار",
        operations: "العمليات",
        monthlySummary: "الملخص الشهري",
        month: "الشهر",
        total: "الإجمالي",
        annualHint:
          "التقرير السنوي مختصر بإجماليات شهرية. لتفاصيل الحركات اليومية، صدّر تقريرًا شهريًا أو ملف CSV.",
      }
    : {
        period: "Period",
        asOf: "As of",
        currency: "Currency",
        newDebts: "New debts",
        payments: "Payments",
        netChange: "Net change",
        overdue: "Overdue",
        top: "Top customers",
        customer: "Customer",
        activity: "Activity",
        newDebtDetails: "New debt details",
        paymentDetails: "Payment details",
        date: "Date",
        description: "Description",
        amount: "Amount",
        count: "Count",
        none: "No data",
        movement: "Balance movement",
        opening: "Opening balance",
        additions: "Additions",
        reductions: "Reductions",
        closing: "Closing balance",
        toMe: "Owed to me",
        byMe: "I owe",
        aging: "Debt aging",
        bucket: "Band",
        customers: "Customers",
        share: "Share",
        amountBands: "Amount bands",
        frequency: "Frequency bands",
        operations: "Operations",
        monthlySummary: "Monthly summary",
        month: "Month",
        total: "Total",
        annualHint:
          "The yearly report is condensed into monthly totals. For daily transaction details, export a monthly report or CSV.",
      };
  const table = (head, rows) =>
    `<table><thead><tr>${head
      .map((cell) => `<th>${escapeHtml(cell)}</th>`)
      .join("")}</tr></thead><tbody>${
      rows.length
        ? rows
            .map(
              (row) =>
                `<tr>${row
                  .map((cell) => `<td>${escapeHtml(cell)}</td>`)
                  .join("")}</tr>`,
            )
            .join("")
        : `<tr><td colspan="${head.length}">${escapeHtml(labels.none)}</td></tr>`
    }</tbody></table>`;
  const analytics = report.analytics;
  const labelOf = (label) => (label ? label[ar ? "ar" : "en"] : "");
  const movementTable = analytics
    ? `<h2>${escapeHtml(labels.movement)}</h2>${table(
        [
          labels.bucket,
          labels.opening,
          labels.additions,
          labels.reductions,
          labels.closing,
          labels.netChange,
        ],
        [
          [
            labels.toMe,
            money(analytics.to.balance.opening),
            money(analytics.to.movement.additions),
            money(analytics.to.movement.reductions),
            money(analytics.to.balance.closing),
            money(analytics.to.balance.change),
          ],
          [
            labels.byMe,
            money(analytics.by.balance.opening),
            money(analytics.by.movement.additions),
            money(analytics.by.movement.reductions),
            money(analytics.by.balance.closing),
            money(analytics.by.balance.change),
          ],
        ],
      )}`
    : "";
  const agingTable = analytics
    ? `<h2>${escapeHtml(labels.aging)}</h2>${table(
        [labels.bucket, labels.count, labels.amount, labels.customers, labels.share],
        analytics.to.aging.rows.map((row) => [
          labelOf(row.label),
          row.count,
          money(row.amount),
          row.customers,
          `${row.share}%`,
        ]),
      )}`
    : "";
  const bucketTable = analytics
    ? `<h2>${escapeHtml(labels.amountBands)}</h2>${table(
        [labels.bucket, labels.count, labels.amount, labels.share],
        analytics.to.buckets.map((row) => [
          labelOf(row.label),
          row.count,
          money(row.total),
          `${row.share}%`,
        ]),
      )}<h2>${escapeHtml(labels.frequency)}</h2>${table(
        [labels.bucket, labels.customers, labels.operations, labels.amount],
        analytics.to.frequency.map((row) => [
          labelOf(row.label),
          row.customers,
          row.operations,
          money(row.activity),
        ]),
      )}`
    : "";
  const annual = report.period === "year";
  const monthlyTable = annual
    ? `<h2>${escapeHtml(labels.monthlySummary)}</h2>${table(
        [
          labels.month,
          `${labels.newDebts} (${labels.count})`,
          `${labels.payments} (${labels.count})`,
          labels.netChange,
        ],
        [
          ...(report.monthly || []).map((row) => [
            row.label,
            `${money(row.newDebts)} (${row.newDebtsCount})`,
            `${money(row.payments)} (${row.paymentsCount})`,
            money(row.netChange),
          ]),
          [
            labels.total,
            `${money(report.newDebts.total)} (${report.newDebts.count})`,
            `${money(report.payments.total)} (${report.payments.count})`,
            money(report.netChange),
          ],
        ],
      )}<p class="muted">${escapeHtml(labels.annualHint)}</p>`
    : "";
  return `<!doctype html>
<html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} - ${escapeHtml(report.label)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif; color: #1c2430; font-size: 12px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 18px 0 6px; }
  .muted { color: #6b7686; }
  .meta { margin: 8px 0 14px; line-height: 1.7; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .box { border: 1px solid #e3e6eb; border-radius: 8px; padding: 10px; }
  .box strong { display: block; font-size: 17px; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  h2 { page-break-after: avoid; }
  th, td { border-bottom: 1px solid #e3e6eb; padding: 6px 4px; text-align: start; }
  th { background: #f5f6f8; font-weight: 700; }
  .good { color: #15803d; }
  .bad { color: #dc2626; }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<div class="muted">${escapeHtml(report.label)}</div>
<div class="meta">
  ${escapeHtml(labels.period)}: ${escapeHtml(report.start)} - ${escapeHtml(report.end)}<br />
  ${escapeHtml(labels.asOf)}: ${escapeHtml(report.asOf)}<br />
  ${escapeHtml(labels.currency)}: ${escapeHtml(report.currency)}
</div>
<div class="grid">
  <div class="box">${escapeHtml(labels.newDebts)}<strong>${escapeHtml(money(report.newDebts.total))}</strong><span class="muted">${escapeHtml(labels.count)}: ${report.newDebts.count}</span></div>
  <div class="box">${escapeHtml(labels.payments)}<strong>${escapeHtml(money(report.payments.total))}</strong><span class="muted">${escapeHtml(labels.count)}: ${report.payments.count}</span></div>
  <div class="box">${escapeHtml(labels.netChange)}<strong class="${report.netChange >= 0 ? "good" : "bad"}">${escapeHtml(money(report.netChange))}</strong></div>
  <div class="box">${escapeHtml(labels.overdue)}<strong class="bad">${escapeHtml(money(report.overdue.total))}</strong><span class="muted">${escapeHtml(labels.count)}: ${report.overdue.count}</span></div>
</div>
${monthlyTable}
${movementTable}
${agingTable}
${bucketTable}
<h2>${escapeHtml(labels.top)}</h2>
${table(
  [labels.customer, labels.activity, labels.newDebts, labels.payments, labels.netChange],
  report.topCustomers.map((row) => [
    row.name,
    money(row.activity),
    money(row.newDebts),
    money(row.payments),
    money(row.net),
  ]),
)}
${
  annual
    ? ""
    : `<h2>${escapeHtml(labels.newDebtDetails)}</h2>
${table(
  [labels.date, labels.customer, labels.description, labels.amount],
  report.newDebts.rows.map((row) => [
    row.date,
    row.contact,
    row.description,
    money(row.amount),
  ]),
)}
<h2>${escapeHtml(labels.paymentDetails)}</h2>
${table(
  [labels.date, labels.customer, labels.description, labels.amount],
  report.payments.rows.map((row) => [
    row.date,
    row.contact,
    row.description,
    money(row.amount),
  ]),
)}`
}
</body>
</html>`;
}

export const buildReportCsv = buildMonthlyReportCsv;
export const buildReportHtml = buildMonthlyReportHtml;
