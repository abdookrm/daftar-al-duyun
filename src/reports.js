import * as FS from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import {
  buildMonthlyReport,
  buildPeriodReport,
  buildReportCsv,
  buildReportHtml,
} from "./reports-core.js";

const fileName = (report, extension) =>
  report.period === "month" && report.month
    ? `monthly-report-${report.month}.${extension}`
    : `${report.period}-report-${report.start}${
        report.end !== report.start ? `_${report.end}` : ""
      }.${extension}`;

const shareFile = async (uri, mimeType, dialogTitle, t) => {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error(t("مشاركة الملفات غير متاحة على هذا الجهاز"));
  await Sharing.shareAsync(uri, { mimeType, dialogTitle });
  return uri;
};

const shareCsv = async (report, { lang, dialogTitle, t }) => {
  const csv = buildReportCsv(report, { lang });
  const name = fileName(report, "csv");
  const uri = `${FS.cacheDirectory}${name}`;
  await FS.writeAsStringAsync(uri, csv, { encoding: FS.EncodingType.UTF8 });
  await shareFile(uri, "text/csv", dialogTitle, t);
  return { name, uri, report };
};

const sharePdf = async (report, { lang, dialogTitle, t }) => {
  const html = buildReportHtml(report, { lang });
  const result = await Print.printToFileAsync({ html });
  const name = fileName(report, "pdf");
  await shareFile(result.uri, "application/pdf", dialogTitle, t);
  return { name, uri: result.uri, report };
};

export async function shareReportCsv(
  state,
  { period = "month", anchor, lang = "ar", topLimit = 7, dialogTitle = "تقرير", t = (text) => text } = {},
) {
  const report = buildPeriodReport(state, { period, anchor, lang, topLimit });
  return shareCsv(report, { lang, dialogTitle, t });
}

export async function shareReportPdf(
  state,
  { period = "month", anchor, lang = "ar", topLimit = 7, dialogTitle = "تقرير", t = (text) => text } = {},
) {
  const report = buildPeriodReport(state, { period, anchor, lang, topLimit });
  return sharePdf(report, { lang, dialogTitle, t });
}

export async function shareMonthlyReportCsv(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري", t = (text) => text } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  return shareCsv(report, { lang, dialogTitle, t });
}

export async function shareMonthlyReportPdf(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري", t = (text) => text } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  return sharePdf(report, { lang, dialogTitle, t });
}
