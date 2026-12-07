import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { buildContactStatementCsv } from "./statement-core.js";
import { currencyOf, localDateKey } from "./format.js";

export async function shareContactStatement(
  state,
  contactId,
  { lang = "ar", dialogTitle = "كشف حساب", t = (text) => text } = {},
) {
  const csv = buildContactStatementCsv(state, contactId, {
    lang,
    currency: currencyOf(state),
  });
  const name = `statement-${contactId}-${localDateKey()}.csv`;
  const uri = `${FS.cacheDirectory}${name}`;
  await FS.writeAsStringAsync(uri, csv, { encoding: FS.EncodingType.UTF8 });
  if (!(await Sharing.isAvailableAsync()))
    throw new Error(t("مشاركة الملفات غير متاحة على هذا الجهاز"));
  await Sharing.shareAsync(uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
    dialogTitle,
  });
  return { name, uri };
}
