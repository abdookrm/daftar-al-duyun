import {
  buildMonthlyReport,
  buildMonthlyReportCsv,
  buildMonthlyReportHtml,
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

export async function shareMonthlyReportCsv(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري" } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  const name = `monthly-report-${report.month}.csv`;
  download(
    name,
    buildMonthlyReportCsv(report, { lang }),
    "text/csv;charset=utf-8",
  );
  return { name, uri: "", report, dialogTitle };
}

export async function shareMonthlyReportPdf(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري" } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  const html = buildMonthlyReportHtml(report, { lang });
  const name = `monthly-report-${report.month}.pdf`;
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
}
