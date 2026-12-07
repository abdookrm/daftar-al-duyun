import { buildContactStatementCsv } from "./statement-core.js";
import { currencyOf, localDateKey } from "./format.js";

export async function shareContactStatement(
  state,
  contactId,
  { lang = "ar" } = {},
) {
  const csv = buildContactStatementCsv(state, contactId, {
    lang,
    currency: currencyOf(state),
  });
  const name = `statement-${contactId}-${localDateKey()}.csv`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
  return { name, uri: "" };
}
