import {
  buildMonthlyReport,
  buildPeriodReport,
  buildReportCsv,
  buildReportHtml,
} from "./reports-core.js";

const download = (name, content, type) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const fileName = (report, extension) =>
  report.period === "month" && report.month
    ? `monthly-report-${report.month}.${extension}`
    : `${report.period}-report-${report.start}${
        report.end !== report.start ? `_${report.end}` : ""
      }.${extension}`;

const shareCsv = (report, { lang, dialogTitle }) => {
  const name = fileName(report, "csv");
  download(name, buildReportCsv(report, { lang }), "text/csv;charset=utf-8");
  return { name, uri: "", report, dialogTitle };
};

const sharePdf = (report, { lang, dialogTitle }) => {
  const html = buildReportHtml(report, { lang });
  const name = fileName(report, "pdf");
  const win = window.open("", "_blank");
  if (!win) throw new Error("تعذّر فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة.");
  win.opener = null;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try {
      if (!win.closed) win.print();
    } catch (error) {}
  }, 350);
  return { name, uri: "", report, dialogTitle };
};

export async function shareReportCsv(
  state,
  { period = "month", anchor, lang = "ar", topLimit = 7, dialogTitle = "تقرير" } = {},
) {
  const report = buildPeriodReport(state, { period, anchor, lang, topLimit });
  return shareCsv(report, { lang, dialogTitle });
}

export async function shareReportPdf(
  state,
  { period = "month", anchor, lang = "ar", topLimit = 7, dialogTitle = "تقرير" } = {},
) {
  const report = buildPeriodReport(state, { period, anchor, lang, topLimit });
  return sharePdf(report, { lang, dialogTitle });
}

export async function shareMonthlyReportCsv(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري" } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  return shareCsv(report, { lang, dialogTitle });
}

export async function shareMonthlyReportPdf(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري" } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  return sharePdf(report, { lang, dialogTitle });
}
