import * as FS from "expo-file-system/legacy";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import {
  buildMonthlyReport,
  buildMonthlyReportCsv,
  buildMonthlyReportHtml,
} from "./reports-core.js";

const fileName = (month, extension) => `monthly-report-${month}.${extension}`;

const shareFile = async (uri, mimeType, dialogTitle, t) => {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error(t("مشاركة الملفات غير متاحة على هذا الجهاز"));
  await Sharing.shareAsync(uri, { mimeType, dialogTitle });
  return uri;
};

export async function shareMonthlyReportCsv(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري", t = (text) => text } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  const csv = buildMonthlyReportCsv(report, { lang });
  const name = fileName(report.month, "csv");
  const uri = `${FS.cacheDirectory}${name}`;
  await FS.writeAsStringAsync(uri, csv, { encoding: FS.EncodingType.UTF8 });
  await shareFile(uri, "text/csv", dialogTitle, t);
  return { name, uri, report };
}

export async function shareMonthlyReportPdf(
  state,
  month,
  { lang = "ar", dialogTitle = "تقرير شهري", t = (text) => text } = {},
) {
  const report = buildMonthlyReport(state, month, { lang });
  const html = buildMonthlyReportHtml(report, { lang });
  const result = await Print.printToFileAsync({ html });
  const name = fileName(report.month, "pdf");
  await shareFile(result.uri, "application/pdf", dialogTitle, t);
  return { name, uri: result.uri, report };
}
