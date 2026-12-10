import { formatAmount } from "../format.js";
import { reportTitle } from "./build.js";

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  // Prevent spreadsheet formula execution from imported names or descriptions.
  const leading = text.replace(/^[\s\uFEFF\u0000-\u001F]+/, "");
  const numeric = /^-?\d+(?:\.\d+)?$/.test(leading);
  const safe =
    /^[=+@]/.test(leading) || (!numeric && leading.startsWith("-"))
      ? `'${text}`
      : text;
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
        side: "التصفية",
        all: "الكل",
        summary: "الملخص",
        newDebts: "ديون جديدة",
        toMe: "لي",
        byMe: "عليّ",
        net: "صافي",
        payments: "مدفوعات",
        netEffect: "صافي أثر المدفوعات",
        netChange: "تغير الفترة",
        overdue: "المتأخرات",
        writtenOff: "ديون معدومة",
        zeroDebts: "ديون بمبلغ صفر",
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
        side: "Filter",
        all: "All",
        summary: "Summary",
        newDebts: "New debts",
        toMe: "Owed to me",
        byMe: "I owe",
        net: "Net",
        payments: "Payments",
        netEffect: "Payment net effect",
        netChange: "Period change",
        overdue: "Overdue",
        writtenOff: "Written-off debts",
        zeroDebts: "Zero-amount debts",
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
  lines.push(
    csvRow([
      labels.side,
      report.side === "to"
        ? labels.toMe
        : report.side === "by"
          ? labels.byMe
          : labels.all,
    ]),
  );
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
  if (report.newDebts.writtenOffCount) {
    lines.push(
      csvRow([
        labels.writtenOff,
        money(report.newDebts.writtenOffTotal),
        labels.count,
        report.newDebts.writtenOffCount,
      ]),
    );
  }
  if (report.newDebts.zeroDebtCount) {
    lines.push(
      csvRow([
        labels.zeroDebts,
        labels.count,
        report.newDebts.zeroDebtCount,
      ]),
    );
  }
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
