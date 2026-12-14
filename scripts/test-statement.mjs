import assert from "node:assert/strict";
import {
  DEFAULT_CURRENCY,
  currencyOf,
  dateLabel,
  formatAmount,
  isIsoDate,
} from "../src/format.js";
import { buildContactStatementCsv } from "../src/statement-core.js";
import {
  buildContactStatementHtml,
  buildContactStatementReport,
  contactNet,
} from "../src/statement-report.js";

const state = {
  settings: { currency: "usd" },
  contacts: [{ id: 1, n: "أحمد", ph: "0912345678" }],
  debts: [
    {
      id: 10,
      c: 1,
      debtor: 1,
      desc: "بضاعة",
      ao: 1000,
      di: "2026-12-01",
    },
    {
      id: 11,
      c: 1,
      debtor: 0,
      desc: "سلفة",
      ao: 500,
      di: "2026-12-02",
    },
  ],
  pays: [
    { id: 20, d: 10, a: -200, dt: "2026-12-03", n: "دفعة أولى" },
    { id: 21, d: 11, a: 100, dt: "2026-12-04", n: "رد جزئي" },
  ],
};

assert.equal(DEFAULT_CURRENCY, "SDG");
assert.equal(currencyOf(state), "USD");
assert.equal(currencyOf({}), "SDG");
assert.equal(formatAmount(-1234.5, "SDG"), "-1,234.5 SDG");
assert.equal(dateLabel("2026-12-07"), "07/12/2026");
assert.equal(isIsoDate("2026-12-07"), true);
assert.equal(isIsoDate("2026-13-07"), false);
assert.equal(isIsoDate(""), false);

const csv = buildContactStatementCsv(state, 1, { lang: "ar" });
assert.ok(csv.startsWith("\uFEFF"));
assert.ok(csv.includes("أحمد"));
assert.ok(csv.includes("0912345678"));
assert.ok(csv.includes("USD"));
assert.ok(csv.includes("بضاعة"));
assert.ok(csv.includes("سلفة"));
assert.ok(csv.includes("دفعة أولى"));
assert.ok(csv.includes("رد جزئي"));
assert.ok(csv.includes("1,000 USD"));
assert.ok(csv.includes("-200 USD"));
assert.ok(csv.includes("500 USD"));
assert.ok(csv.includes("100 USD"));

const english = buildContactStatementCsv(state, 1, { lang: "en" });
assert.ok(english.includes("Account statement"));
assert.ok(english.includes("Owed to me"));
assert.ok(english.includes("I owe"));

const injectionState = {
  ...state,
  contacts: state.contacts.map((contact) =>
    Number(contact.id) === 1
      ? { ...contact, n: '=HYPERLINK("https://example.test")' }
      : contact,
  ),
};
const injectionCsv = buildContactStatementCsv(injectionState, 1, {
  lang: "en",
});
assert.ok(injectionCsv.includes("'=HYPERLINK("));

const leadingSpaceInjection = buildContactStatementCsv(
  {
    ...state,
    contacts: state.contacts.map((contact) =>
      Number(contact.id) === 1 ? { ...contact, n: "  =1+1" } : contact,
    ),
  },
  1,
  { lang: "en" },
);
assert.ok(leadingSpaceInjection.includes("'  =1+1"));

const missing = (() => {
  try {
    buildContactStatementCsv(state, 99);
    return false;
  } catch {
    return true;
  }
})();
assert.equal(missing, true);

const report = buildContactStatementReport(state, 1, {
  lang: "ar",
  today: "2026-12-11",
});
assert.equal(report.contact.name, "أحمد");
assert.equal(report.summary.to, 800);
assert.equal(report.summary.by, 600);
assert.equal(report.summary.net, 200);
assert.equal(report.summary.paymentCount, 2);
assert.equal(report.summary.debtCount, 2);
assert.equal(report.summary.collectionRate, 20);
assert.equal(report.debts.length, 2);
assert.equal(report.payments.length, 2);
assert.equal(contactNet(state, 1), 200);
assert.equal(report.waterfall.opening, 1000);
assert.equal(report.waterfall.closing, 200);
assert.equal(report.waterfall.steps[0].kind, "opening");
assert.equal(report.waterfall.steps.at(-1).kind, "closing");
assert.equal(report.waterfall.steps[2].type, "payment");
assert.equal(report.waterfall.steps[2].paymentId, 20);
assert.equal(report.weekly.length, 1);
assert.equal(report.weekly[0].start, "2026-11-30");
assert.equal(report.weekly[0].additions, 1000);
assert.equal(report.weekly[0].deductions, 800);
assert.equal(report.weekly[0].net, 200);
assert.equal(report.weekly[0].balance, 200);
assert.equal(report.weekly.at(-1).balance, report.summary.net);
assert.equal(report.waterfall.steps.length, 5);

const html = buildContactStatementHtml(report, { lang: "ar" });
assert.ok(html.startsWith("<!doctype html>"));
assert.ok(html.includes('dir="rtl"'));
assert.ok(html.includes("كشف حساب"));
assert.ok(html.includes("أحمد"));
assert.ok(html.includes("تفاصيل الدفعات"));
assert.ok(html.includes("1,000 USD"));
assert.ok(html.includes("<svg"));
assert.ok(html.includes("الرصيد في البداية"));
assert.ok(html.includes("الرصيد النهائي"));
assert.ok(html.includes("دائرة حركة الرصيد"));
assert.ok(html.includes('class="chart-card"'));
assert.ok(html.includes('class="data-table"'));
assert.ok(html.includes('class="badge'));
assert.ok(html.includes('class="preview-actions"'));
assert.ok(html.includes("print-color-adjust: exact"));
assert.ok(html.includes("طباعة / حفظ PDF"));
assert.ok(html.includes("دفعة أولى"));
assert.ok(html.includes("رد جزئي"));
assert.ok(html.includes("<table"));
assert.ok(!html.includes('class="payments-page"'));
assert.ok(!html.includes("الإحصائيات الأسبوعية"));
assert.ok(!html.includes("page-break-before"));
assert.ok(!html.includes("<script"));

const htmlEn = buildContactStatementHtml(
  buildContactStatementReport(state, 1, { lang: "en", today: "2026-12-11" }),
  { lang: "en" },
);
assert.ok(htmlEn.includes('dir="ltr"'));
assert.ok(htmlEn.includes("Account statement"));
assert.ok(htmlEn.includes("Payment details"));
assert.ok(htmlEn.includes("Print / Save PDF"));

const settledReport = buildContactStatementReport(
  {
    settings: { currency: "usd" },
    contacts: [{ id: 2, n: "سارة" }],
    debts: [
      { id: 30, c: 2, debtor: 0, desc: "سلفة", ao: 500, di: "2026-12-01" },
    ],
    pays: [{ id: 31, d: 30, a: -500, dt: "2026-12-05", n: "سداد" }],
  },
  2,
  { lang: "ar", today: "2026-12-11" },
);
assert.equal(settledReport.summary.net, 0);
assert.equal(settledReport.waterfall.opening, -500);
assert.equal(settledReport.waterfall.closing, 0);
assert.equal(settledReport.waterfall.steps.at(-1).value, 0);

const writtenOffState = {
  settings: { currency: "usd" },
  contacts: [{ id: 3, n: "ليلى" }],
  debts: [
    {
      id: 40,
      c: 3,
      debtor: 1,
      desc: "بضاعة",
      ao: 500,
      di: "2026-12-01",
      due: "2026-12-10",
      settled: true,
      closed: "2026-12-08",
      writeOff: { date: "2026-12-08", reason: "تعذر التحصيل" },
    },
  ],
  pays: [{ id: 41, d: 40, a: -100, dt: "2026-12-05", n: "دفعة" }],
};
const writtenOffReport = buildContactStatementReport(writtenOffState, 3, {
  lang: "ar",
  today: "2026-12-11",
});
assert.equal(contactNet(writtenOffState, 3), 0);
assert.equal(writtenOffReport.summary.net, 0);
assert.equal(writtenOffReport.summary.outstanding, 0);
assert.equal(writtenOffReport.summary.writtenOffCount, 1);
assert.equal(writtenOffReport.debts[0].status, "writtenOff");
assert.equal(writtenOffReport.debts[0].balance, 0);
assert.equal(writtenOffReport.waterfall.closing, 0);
assert.ok(
  writtenOffReport.waterfall.steps.some(
    (step) => step.type === "writeOff" && step.value === -400,
  ),
);
const writtenOffCsv = buildContactStatementCsv(writtenOffState, 3, {
  lang: "ar",
  today: "2026-12-11",
});
assert.ok(writtenOffCsv.includes("إعدام الدين"));
assert.ok(writtenOffCsv.includes("-400 USD"));

console.log(
  "ok - statement CSV includes contact, debts, payments, currency, and summary",
);
console.log(
  "ok - statement report includes summary, debts, payments, and HTML",
);
console.log("ok - formatting and date validation reject invalid values");
console.log("4/4 passed");
