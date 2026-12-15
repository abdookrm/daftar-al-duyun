import assert from "node:assert/strict";
import {
  buildMonthlyReport,
  buildMonthlyReportCsv,
  buildMonthlyReportHtml,
  buildPeriodReport,
  monthKeyOf,
  monthBounds,
  shiftMonthKey,
} from "../src/reports-core.js";
import { ensureLang } from "../src/i18n.js";

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const state = {
  settings: { currency: "SDG" },
  contacts: [
    { id: 1, n: "أحمد", ph: "0912345678" },
    { id: 2, n: "خالد", ph: "0922222222" },
  ],
  debts: [
    {
      id: 10,
      c: 1,
      debtor: 1,
      ao: 1000,
      di: "2026-12-01",
      due: "2026-12-05",
      desc: "بضاعة",
    },
    {
      id: 11,
      c: 2,
      debtor: 0,
      ao: 500,
      di: "2026-11-20",
      due: "2026-11-30",
      desc: "سلفة",
    },
    {
      id: 12,
      c: 1,
      debtor: 1,
      ao: 300,
      di: "2026-12-07",
      due: "2026-12-20",
      desc: "خدمة",
    },
  ],
  pays: [
    { id: 20, d: 10, a: -200, dt: "2026-12-03", n: "دفعة" },
    { id: 21, d: 11, a: -100, dt: "2026-12-04", n: "سداد" },
  ],
};

test("month helpers move across years", () => {
  assert.equal(monthKeyOf(new Date(2026, 11, 8)), "2026-12");
  assert.equal(shiftMonthKey("2026-01", -1), "2025-12");
  assert.equal(shiftMonthKey("2026-12", 1), "2027-01");
  assert.deepEqual(monthBounds("2026-02"), {
    start: "2026-02-01",
    end: "2026-02-28",
    startDate: new Date(2026, 1, 1),
    endDate: new Date(2026, 1, 28),
  });
});

test("monthly report computes new debts, payments, net change, and overdue", () => {
  const report = buildMonthlyReport(state, "2026-12", {
    lang: "ar",
    today: "2026-12-08",
  });
  assert.equal(report.start, "2026-12-01");
  assert.equal(report.end, "2026-12-31");
  assert.equal(report.asOf, "2026-12-08");
  assert.equal(report.newDebts.total, 1300);
  assert.equal(report.newDebts.toMe, 1300);
  assert.equal(report.newDebts.byMe, 0);
  assert.equal(report.newDebts.count, 2);
  assert.equal(report.payments.total, 300);
  assert.equal(report.payments.count, 2);
  assert.equal(report.payments.netEffect, -100);
  assert.equal(report.netChange, 1200);
  assert.equal(report.overdue.total, 1200);
  assert.equal(report.overdue.count, 2);
  assert.equal(report.topCustomers[0].name, "أحمد");
  assert.equal(report.topCustomers[0].activity, 1500);
});

test("monthly report ignores entries after today in the current month", () => {
  const future = {
    ...state,
    debts: [
      ...state.debts,
      { id: 30, c: 1, debtor: 1, ao: 900, di: "2026-12-31", desc: "لاحق" },
    ],
    pays: [
      ...state.pays,
      { id: 31, d: 10, a: -50, dt: "2026-12-30", n: "لاحق" },
    ],
  };
  const report = buildMonthlyReport(future, "2026-12", {
    lang: "ar",
    today: "2026-12-08",
  });
  assert.equal(report.newDebts.total, 1300);
  assert.equal(report.payments.total, 300);
  assert.equal(report.topCustomers[0].activity, 1500);
});

test("monthly report respects a past month cutoff", () => {
  const report = buildMonthlyReport(state, "2026-11", {
    lang: "ar",
    today: "2026-12-08",
  });
  assert.equal(report.asOf, "2026-11-30");
  assert.equal(report.newDebts.total, 500);
  assert.equal(report.newDebts.byMe, 500);
  assert.equal(report.newDebts.count, 1);
  assert.equal(report.payments.total, 0);
  assert.equal(report.overdue.total, 0);
  assert.equal(report.netChange, -500);
});

test("monthly report excludes unknown payment debts", () => {
  const report = buildMonthlyReport(
    {
      ...state,
      pays: [...state.pays, { id: 99, d: 999, a: -1000, dt: "2026-12-05" }],
    },
    "2026-12",
    { lang: "ar", today: "2026-12-08" },
  );
  assert.equal(report.payments.total, 300);
  assert.equal(report.payments.count, 2);
});

test("period report supports day, week, month, and year", () => {
  const day = buildPeriodReport(state, {
    period: "day",
    anchor: "2026-12-07",
    lang: "ar",
    today: "2026-12-08",
  });
  assert.equal(day.start, "2026-12-07");
  assert.equal(day.end, "2026-12-07");
  assert.equal(day.newDebts.total, 300);
  assert.equal(day.payments.total, 0);

  const week = buildPeriodReport(state, {
    period: "week",
    anchor: "2026-12-07",
    lang: "ar",
    today: "2026-12-08",
  });
  assert.equal(week.start, "2026-12-01");
  assert.equal(week.end, "2026-12-07");
  assert.equal(week.newDebts.total, 1300);
  assert.equal(week.payments.total, 300);

  const year = buildPeriodReport(state, {
    period: "year",
    anchor: "2026-12-07",
    lang: "ar",
    today: "2026-12-08",
  });
  assert.equal(year.start, "2026-01-01");
  assert.equal(year.end, "2026-12-08");
  assert.equal(year.newDebts.total, 1800);
  assert.equal(year.payments.total, 300);
  assert.equal(year.monthly.length, 12);
  assert.equal(year.monthly[0].month, "2026-01");
  assert.equal(year.monthly[10].newDebts, 500);
  assert.equal(year.monthly[10].payments, 0);
  assert.equal(year.monthly[11].newDebts, 1300);
  assert.equal(year.monthly[11].payments, 300);
  assert.equal(year.monthly[11].netChange, 1200);
  assert.equal(
    year.monthly.reduce((sum, row) => sum + row.newDebts, 0),
    year.newDebts.total,
  );
  assert.equal(
    year.monthly.reduce((sum, row) => sum + row.payments, 0),
    year.payments.total,
  );
});

test("yearly HTML is condensed into monthly totals without transaction rows", () => {
  const report = buildPeriodReport(state, {
    period: "year",
    anchor: "2026-12-07",
    lang: "ar",
    today: "2026-12-08",
  });
  const html = buildMonthlyReportHtml(report, { lang: "ar" });
  assert.match(html, /الملخص الشهري/);
  assert.match(html, /يناير 2026/);
  assert.match(html, /الإجمالي/);
  assert.doesNotMatch(html, /تفاصيل الديون الجديدة/);
  assert.doesNotMatch(html, /تفاصيل المدفوعات/);
  assert.doesNotMatch(html, /بضاعة/);
  assert.ok(html.length < 20000);
});

test("period report respects the top customer limit and title", () => {
  const report = buildPeriodReport(state, {
    period: "week",
    anchor: "2026-12-07",
    lang: "ar",
    topLimit: 1,
    today: "2026-12-08",
  });
  assert.equal(report.topCustomers.length, 1);
  const csv = buildMonthlyReportCsv(report, { lang: "ar" });
  assert.match(csv, /تقرير أسبوعي/);
});

test("report labels and titles use the selected language", async () => {
  await ensureLang("zh");
  const report = buildPeriodReport(state, {
    period: "week",
    anchor: "2026-12-07",
    lang: "zh",
    topLimit: 1,
    today: "2026-12-08",
  });
  const csv = buildMonthlyReportCsv(report, { lang: "zh" });
  assert.match(csv, /周报/);
  assert.match(csv, /客户/);
  const html = buildMonthlyReportHtml(report, { lang: "zh" });
  assert.match(html, /dir="ltr"/);
  assert.match(html, /客户/);
  assert.match(html, /周报/);
  assert.match(html, /0 – 30 天/);
});

test("CSV and HTML include the summary and escape cells", () => {
  const report = buildMonthlyReport(
    {
      ...state,
      contacts: [
        { id: 1, n: 'أحمد "أ"', ph: "0912345678" },
        { id: 2, n: "=1+1", ph: "-1+cmd" },
      ],
    },
    "2026-12",
    { lang: "ar", today: "2026-12-08" },
  );
  const csv = buildMonthlyReportCsv(report, { lang: "ar" });
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /ديون جديدة/);
  assert.match(csv, /"أحمد ""أ"""/);
  assert.match(csv, /'=1\+1/);
  assert.match(csv, /'-1\+cmd/);
  const html = buildMonthlyReportHtml(report, { lang: "ar" });
  assert.match(html, /dir="rtl"/);
  assert.match(html, /أحمد &quot;أ&quot;/);
  assert.match(html, /print-color-adjust: exact/);
});

test("report side filter keeps owed-to-me and I-owe separate", () => {
  const toReport = buildPeriodReport(state, {
    period: "month",
    anchor: "2026-12-07",
    lang: "ar",
    today: "2026-12-08",
    side: "to",
  });
  assert.equal(toReport.side, "to");
  assert.equal(toReport.newDebts.total, 1300);
  assert.equal(toReport.newDebts.byMe, 0);
  assert.equal(toReport.payments.total, 200);
  assert.equal(toReport.overdue.total, 800);
  assert.equal(toReport.topCustomers[0].name, "أحمد");

  const byReport = buildPeriodReport(state, {
    period: "month",
    anchor: "2026-12-07",
    lang: "ar",
    today: "2026-12-08",
    side: "by",
  });
  assert.equal(byReport.side, "by");
  assert.equal(byReport.newDebts.total, 0);
  assert.equal(byReport.payments.total, 100);
  assert.equal(byReport.overdue.total, 400);
  assert.equal(byReport.topCustomers[0].name, "خالد");
});

test("new debt totals keep original amounts and exclude written-off rows", () => {
  const report = buildPeriodReport(
    {
      ...state,
      debts: [
        ...state.debts,
        {
          id: 40,
          c: 1,
          debtor: 1,
          ao: 700,
          di: "2026-12-04",
          due: "2026-12-20",
          writeOff: { date: "2026-12-06", reason: "تعذر التحصيل" },
        },
        {
          id: 41,
          c: 1,
          debtor: 1,
          ao: 0,
          di: "2026-12-04",
          due: "2026-12-20",
        },
        {
          id: 42,
          c: 1,
          debtor: 1,
          ao: 300,
          di: "2026-11-20",
          due: "2026-12-20",
          writeOff: { date: "2026-12-05", reason: "تعذر التحصيل" },
        },
      ],
    },
    {
      period: "month",
      anchor: "2026-12-07",
      lang: "ar",
      today: "2026-12-08",
    },
  );
  assert.equal(report.newDebts.total, 1300);
  assert.equal(report.newDebts.count, 2);
  assert.equal(report.newDebts.writtenOffCount, 2);
  assert.equal(report.newDebts.writtenOffTotal, 1000);
  assert.equal(report.newDebts.zeroDebtCount, 1);
  const csv = buildMonthlyReportCsv(report, { lang: "ar" });
  assert.match(csv, /ديون معدومة/);
  assert.match(csv, /التصفية/);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
if (failed) process.exit(1);
