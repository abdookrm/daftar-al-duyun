import { buildContactStatementCsv } from "./statement-core.js";
import {
  buildContactStatementHtml,
  buildContactStatementReport,
} from "./statement-report.js";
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

const openHtmlPreview = (html) => {
  let url = "";
  try {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    url = URL.createObjectURL(blob);
    const opened = window.open(url, "_blank");
    if (!opened) {
      URL.revokeObjectURL(url);
      return false;
    }
    try {
      opened.opener = null;
    } catch (error) {}
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  } catch (error) {
    if (url) URL.revokeObjectURL(url);
    return false;
  }
};

export async function shareContactStatementPdf(
  state,
  contactId,
  { lang = "ar", dialogTitle = "كشف حساب" } = {},
) {
  const report = buildContactStatementReport(state, contactId, {
    lang,
    currency: currencyOf(state),
  });
  const html = buildContactStatementHtml(report, { lang });
  const name = `statement-${contactId}-${localDateKey()}.pdf`;
  if (typeof window !== "undefined" && window.daftarDesktop?.savePdf) {
    const saved = await window.daftarDesktop.savePdf({ html, name });
    return {
      name,
      uri: saved || "",
      report,
      dialogTitle,
      saved: Boolean(saved),
    };
  }
  if (openHtmlPreview(html))
    return { name, uri: "", report, dialogTitle, previewed: true };
  printHtml(html);
  return { name, uri: "", report, dialogTitle, printed: true };
}
