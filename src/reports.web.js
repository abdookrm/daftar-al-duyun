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

const printHtml = (html) => {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.right = "0";
  frame.style.bottom = "0";
  frame.style.width = "1px";
  frame.style.height = "1px";
  frame.style.border = "0";
  frame.style.opacity = "0";
  frame.srcdoc = html;
  frame.onload = () => {
    setTimeout(() => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch (error) {}
      setTimeout(() => frame.remove(), 1500);
    }, 250);
  };
  document.body.appendChild(frame);
};

const sharePdf = async (report, { lang, dialogTitle }) => {
  const html = buildReportHtml(report, { lang });
  const name = fileName(report, "pdf");
  if (typeof window !== "undefined" && window.daftarDesktop?.savePdf) {
    const saved = await window.daftarDesktop.savePdf({ html, name });
    return { name, uri: saved || "", report, dialogTitle, saved: Boolean(saved) };
  }
  printHtml(html);
  return { name, uri: "", report, dialogTitle, printed: true };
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
