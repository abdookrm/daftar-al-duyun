import { currencyOf, dateLabel, formatAmount, localDateKey } from "./format.js";

const isoDateKey = (value) => {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value || ""));
  return match ? match[1] : "";
};

const paymentDate = (payment) =>
  isoDateKey(payment?.dt) || isoDateKey(payment?.at);

const addDaysKey = (iso, days) => {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const dayGap = (from, to) => {
  const left = Date.parse(`${from}T00:00:00Z`);
  const right = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return 0;
  return Math.round((right - left) / 86400000);
};

const roundReport = (value) => Math.round((Number(value) || 0) * 100) / 100;

const debtTitle = (debt, lang) => {
  if (debt.desc) return debt.desc;
  return lang === "ar" ? "حساب بدون وصف" : "Account without description";
};

const labelsFor = (ar) =>
  ar
    ? {
        title: "كشف حساب",
        customer: "الزبون",
        phone: "الهاتف",
        currency: "العملة",
        generated: "تاريخ الكشف",
        to: "لي",
        by: "عليّ",
        balance: "الرصيد",
        totalDebt: "إجمالي الديون",
        totalPaid: "إجمالي المسدد",
        outstanding: "إجمالي المتبقي",
        overdue: "المتأخر",
        dueSoon: "قريب الاستحقاق",
        collectionRate: "نسبة التحصيل",
        paymentsCount: "عدد الدفعات",
        debtsCount: "عدد الديون",
        openDebts: "ديون مفتوحة",
        settledDebts: "ديون مسددة",
        writtenOff: "ديون معدومة",
        averagePayment: "متوسط الدفعة",
        averageInterval: "متوسط الفترة بين الدفعات",
        lastPayment: "آخر دفعة",
        onTimeRate: "السداد في الموعد",
        nextDue: "الاستحقاق القادم",
        debts: "تفاصيل الديون",
        payments: "تفاصيل الدفعات",
        date: "التاريخ",
        due: "الاستحقاق",
        description: "الوصف",
        principal: "الأصل",
        paid: "المسدد",
        remaining: "المتبقي",
        status: "الحالة",
        amount: "المبلغ",
        balanceAfter: "المتبقي بعد الحركة",
        none: "لا توجد بيانات",
        note: "هذا الكشف معلوماتي ومبني على البيانات المسجلة في دفتر الديون حتى تاريخ إنشائه.",
        waterfall: "مخطط حركة الرصيد",
        chartHint:
          "يبدأ المخطط بالرصيد في البداية، ثم الإضافات والخصومات بالترتيب حتى الرصيد الحالي أو الصفر.",
        opening: "الرصيد في البداية",
        closing: "الرصيد النهائي",
        addition: "إضافة",
        deduction: "خصم",
        other: "أخرى",
        statuses: {
          open: "مفتوح",
          dueSoon: "قريب الاستحقاق",
          overdue: "متأخر",
          settled: "مسدد",
          writtenOff: "معدم",
        },
      }
    : {
        title: "Account statement",
        customer: "Customer",
        phone: "Phone",
        currency: "Currency",
        generated: "Statement date",
        to: "Owed to me",
        by: "I owe",
        balance: "Balance",
        totalDebt: "Total debts",
        totalPaid: "Total paid",
        outstanding: "Total outstanding",
        overdue: "Overdue",
        dueSoon: "Due soon",
        collectionRate: "Collection rate",
        paymentsCount: "Payments",
        debtsCount: "Debts",
        openDebts: "Open debts",
        settledDebts: "Settled debts",
        writtenOff: "Written-off debts",
        averagePayment: "Average payment",
        averageInterval: "Average payment interval",
        lastPayment: "Last payment",
        onTimeRate: "Paid on time",
        nextDue: "Next due",
        debts: "Debt details",
        payments: "Payment details",
        date: "Date",
        due: "Due",
        description: "Description",
        principal: "Principal",
        paid: "Paid",
        remaining: "Remaining",
        status: "Status",
        amount: "Amount",
        balanceAfter: "Balance after",
        none: "No data",
        note: "This statement is informational and is based on the data recorded in Daftar Al-Duyun at the time it was generated.",
        waterfall: "Balance movement",
        chartHint:
          "The chart starts with the opening balance, then additions and deductions in order until the current balance or zero.",
        opening: "Opening balance",
        closing: "Closing balance",
        addition: "Addition",
        deduction: "Deduction",
        other: "Other",
        statuses: {
          open: "Open",
          dueSoon: "Due soon",
          overdue: "Overdue",
          settled: "Settled",
          writtenOff: "Written off",
        },
      };

const statusOf = (debt, balance, today) => {
  const writeOffDate = isoDateKey(debt?.writeOff?.date);
  const writtenOff = Boolean(
    debt?.writeOff && (!writeOffDate || writeOffDate <= today),
  );
  if (writtenOff) return "writtenOff";
  if (debt?.settled || Math.abs(balance) < 0.005) return "settled";
  const due = isoDateKey(debt?.due);
  if (due && due < today) return "overdue";
  if (due && due <= addDaysKey(today, 7)) return "dueSoon";
  return "open";
};

export function contactNet(state, contactId) {
  const paid = new Map();
  for (const payment of state?.pays || []) {
    const key = String(payment?.d ?? "");
    paid.set(key, (paid.get(key) || 0) + (Number(payment?.a) || 0));
  }
  let net = 0;
  for (const debt of state?.debts || []) {
    if (String(debt?.c) !== String(contactId)) continue;
    const writeOffDate = isoDateKey(debt?.writeOff?.date);
    const writtenOff = Boolean(
      debt?.writeOff && (!writeOffDate || writeOffDate <= localDateKey()),
    );
    const amount = writtenOff
      ? 0
      : (Number(debt?.ao) || 0) + (paid.get(String(debt.id)) || 0);
    net += debt.debtor ? amount : -amount;
  }
  return roundReport(net);
}

export function buildContactStatementReport(
  state,
  contactId,
  { lang = "ar", currency = currencyOf(state), today = localDateKey() } = {},
) {
  const contact = (state?.contacts || []).find(
    (item) => Number(item.id) === Number(contactId),
  );
  if (!contact)
    throw new Error(lang === "ar" ? "الزبون غير موجود" : "Customer not found");
  const langLabels = labelsFor(lang === "ar");

  const debts = (state?.debts || [])
    .filter((item) => Number(item.c) === Number(contactId))
    .slice()
    .sort(
      (left, right) =>
        String(left.di || "").localeCompare(String(right.di || "")) ||
        Number(left.id) - Number(right.id),
    );
  const allPayments = Array.isArray(state?.pays) ? state.pays : [];
  const prepared = [];
  const paymentDates = new Set();
  let to = 0;
  let by = 0;
  let totalPrincipal = 0;
  let totalPaid = 0;
  let overdueAmount = 0;
  let dueSoonAmount = 0;
  let openCount = 0;
  let settledCount = 0;
  let writtenOffCount = 0;
  let paymentCount = 0;
  let duePaymentCount = 0;
  let onTimeCount = 0;
  let lastPaymentDate = "";
  let firstDate = "";
  let lastActivityDate = "";
  let nextDue = "";

  for (const debt of debts) {
    const principal = Math.abs(Number(debt.ao) || 0);
    const signedInitial = debt.debtor ? principal : -principal;
    const debtPays = allPayments
      .filter((payment) => Number(payment.d) === Number(debt.id))
      .slice()
      .sort(
        (left, right) =>
          String(paymentDate(left)).localeCompare(String(paymentDate(right))) ||
          Number(left.id) - Number(right.id),
      );
    let running = 0;
    let debtPaid = 0;
    const entries = [];
    if (principal || debt.di) {
      running += signedInitial;
      const date = isoDateKey(debt.di);
      entries.push({
        date,
        type: "debt",
        description: debtTitle(debt, lang),
        amount: signedInitial,
        balance: running,
      });
      if (date && (!firstDate || date < firstDate)) firstDate = date;
      if (date && (!lastActivityDate || date > lastActivityDate))
        lastActivityDate = date;
    }
    for (const payment of debtPays) {
      const signedPayment = debt.debtor
        ? Number(payment.a) || 0
        : -(Number(payment.a) || 0);
      running += signedPayment;
      const date = paymentDate(payment);
      const note = payment.n || payment.r || "";
      entries.push({
        date,
        type: "payment",
        description: note || debtTitle(debt, lang),
        amount: signedPayment,
        balance: running,
        paymentId: payment.id,
        debtId: debt.id,
      });
      if (signedPayment < 0) debtPaid += -signedPayment;
      paymentCount += 1;
      if (date) {
        paymentDates.add(date);
        if (!lastPaymentDate || date > lastPaymentDate) lastPaymentDate = date;
        if (!lastActivityDate || date > lastActivityDate)
          lastActivityDate = date;
      }
      if (debt.due && date) {
        duePaymentCount += 1;
        if (date <= debt.due) onTimeCount += 1;
      }
    }

    const status = statusOf(debt, running, today);
    if (status === "writtenOff") writtenOffCount += 1;
    else if (status === "settled") settledCount += 1;
    else {
      openCount += 1;
      if (status === "overdue") overdueAmount += Math.abs(running);
      if (status === "dueSoon") dueSoonAmount += Math.abs(running);
      const due = isoDateKey(debt.due);
      if (due && (!nextDue || due < nextDue)) nextDue = due;
    }
    if (running >= 0) to += running;
    else by += -running;
    totalPrincipal += principal;
    totalPaid += debtPaid;
    const closed = isoDateKey(debt.closed);
    if (closed && (!lastActivityDate || closed > lastActivityDate))
      lastActivityDate = closed;
    prepared.push({
      id: debt.id,
      date: isoDateKey(debt.di),
      due: isoDateKey(debt.due),
      description: debtTitle(debt, lang),
      principal: roundReport(principal),
      paid: roundReport(debtPaid),
      balance: roundReport(Math.abs(running)),
      signedBalance: roundReport(running),
      status,
      side: debt.debtor ? "to" : "by",
      entries,
    });
  }

  const sortedPaymentDates = [...paymentDates].sort();
  let averagePaymentInterval = null;
  if (sortedPaymentDates.length > 1) {
    let total = 0;
    for (let index = 1; index < sortedPaymentDates.length; index += 1)
      total += dayGap(sortedPaymentDates[index - 1], sortedPaymentDates[index]);
    averagePaymentInterval =
      Math.round((total / (sortedPaymentDates.length - 1)) * 10) / 10;
  }

  const payments = prepared
    .flatMap((debt) =>
      debt.entries
        .filter((entry) => entry.type === "payment")
        .map((entry) => ({
          ...entry,
          debtId: debt.id,
          debtDescription: debt.description,
        })),
    )
    .sort(
      (left, right) =>
        String(right.date).localeCompare(String(left.date)) ||
        Number(right.paymentId) - Number(left.paymentId),
    );

  const timeline = prepared
    .flatMap((debt) =>
      debt.entries.map((entry) => ({
        ...entry,
        debtId: debt.id,
        debtDescription: debt.description,
      })),
    )
    .sort(
      (left, right) =>
        String(left.date).localeCompare(String(right.date)) ||
        (left.type === "debt" ? -1 : 1) - (right.type === "debt" ? -1 : 1) ||
        Number(left.paymentId || 0) - Number(right.paymentId || 0),
    );
  const openingEntry = timeline.find((entry) => entry.type === "debt") || null;
  const opening = roundReport(openingEntry ? openingEntry.amount : 0);
  const events = timeline.filter((entry) => entry !== openingEntry);
  const maxChartEvents = 8;
  const chartEvents = events.slice(0, maxChartEvents);
  if (events.length > maxChartEvents) {
    const rest = events.slice(maxChartEvents);
    const amount = rest.reduce(
      (sum, entry) => sum + (Number(entry.amount) || 0),
      0,
    );
    chartEvents.push({
      date: "",
      description: langLabels.other,
      amount: roundReport(amount),
    });
  }
  let running = opening;
  const waterfallSteps = [
    { kind: "opening", value: opening, start: 0, end: opening },
  ];
  for (const event of chartEvents) {
    const amount = roundReport(event.amount);
    const start = running;
    running = roundReport(running + amount);
    waterfallSteps.push({
      kind: amount >= 0 ? "addition" : "deduction",
      label: event.description,
      date: event.date,
      value: amount,
      start,
      end: running,
    });
  }
  waterfallSteps.push({
    kind: "closing",
    value: running,
    start: 0,
    end: running,
  });
  const waterfall = {
    opening,
    closing: running,
    steps: waterfallSteps,
  };

  const net = roundReport(to - by);
  const outstanding = roundReport(to + by);
  const collectionRate =
    totalPrincipal > 0
      ? Math.min(100, Math.round((totalPaid / totalPrincipal) * 1000) / 10)
      : 0;
  const onTimeRate =
    duePaymentCount > 0
      ? Math.round((onTimeCount / duePaymentCount) * 1000) / 10
      : null;

  return {
    contact: {
      id: contact.id,
      name: contact.n || "",
      phone: contact.ph || "",
    },
    currency,
    lang,
    today,
    generatedAt: new Date().toISOString(),
    summary: {
      to: roundReport(to),
      by: roundReport(by),
      net,
      outstanding,
      totalPrincipal: roundReport(totalPrincipal),
      totalPaid: roundReport(totalPaid),
      overdueAmount: roundReport(overdueAmount),
      dueSoonAmount: roundReport(dueSoonAmount),
      openCount,
      settledCount,
      writtenOffCount,
      paymentCount,
      debtCount: prepared.length,
      averagePayment: paymentCount ? roundReport(totalPaid / paymentCount) : 0,
      collectionRate,
      onTimeRate,
      lastPaymentDate,
      firstDate,
      lastActivityDate,
      nextDue,
      averagePaymentInterval,
    },
    debts: prepared.map(({ entries, ...debt }) => debt),
    payments,
    waterfall,
  };
}

const escapeHtml = (value) =>
  String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const truncateText = (value, max = 18) => {
  const text = String(value || "");
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

const buildWaterfallSvg = (report, labels, money, date, ar) => {
  const steps = report.waterfall?.steps || [];
  if (!steps.length) return "";
  const chartSteps = ar ? [...steps].reverse() : steps;
  const width = 760;
  const height = 310;
  const left = 20;
  const right = 20;
  const top = 42;
  const plotHeight = 170;
  const values = chartSteps
    .flatMap((step) => [Number(step.start) || 0, Number(step.end) || 0])
    .concat([0]);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < 0.005) {
    min -= 1;
    max += 1;
  }
  const padding = (max - min) * 0.18;
  min -= padding;
  max += padding;
  const y = (value) => top + ((max - value) / (max - min)) * plotHeight;
  const slot = (width - left - right) / chartSteps.length;
  const barWidth = Math.min(64, slot * 0.58);
  const zeroY = y(0);
  const zeroLine =
    min < 0 && max > 0
      ? `<line x1="${left}" y1="${zeroY}" x2="${width - right}" y2="${zeroY}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4 4" />`
      : "";
  const bars = chartSteps
    .map((step, index) => {
      const value = Number(step.value) || 0;
      const start = Number(step.start) || 0;
      const end = Number(step.end) || 0;
      const x = left + slot * index + slot / 2;
      const startY = y(start);
      const endY = y(end);
      const barTop = Math.min(startY, endY);
      const barHeight = Math.max(2, Math.abs(endY - startY));
      const color =
        step.kind === "addition"
          ? "#15803d"
          : step.kind === "deduction"
            ? "#dc2626"
            : "#1d4ed8";
      const label =
        step.kind === "opening"
          ? labels.opening
          : step.kind === "closing"
            ? labels.closing
            : step.label || "";
      const valueLabel =
        step.kind === "addition" && value > 0
          ? `+${money(value)}`
          : money(value);
      const valueY = value >= 0 ? barTop - 7 : barTop + barHeight + 15;
      const labelY = top + plotHeight + 20;
      const dateY = labelY + 14;
      const connector =
        index > 0
          ? `<line x1="${left + slot * (index - 1) + slot / 2}" y1="${y(start)}" x2="${x}" y2="${y(start)}" stroke="#94a3b8" stroke-width="1" stroke-dasharray="3 3" />`
          : "";
      return `${connector}<rect x="${x - barWidth / 2}" y="${barTop}" width="${barWidth}" height="${barHeight}" rx="3" fill="${color}" opacity="0.92" /><text x="${x}" y="${valueY}" text-anchor="middle" font-size="10" font-weight="700" fill="${color}" direction="ltr" unicode-bidi="isolate">${escapeHtml(valueLabel)}</text><text x="${x}" y="${labelY}" text-anchor="middle" font-size="9" fill="#1c2430">${escapeHtml(truncateText(label))}</text>${step.date ? `<text x="${x}" y="${dateY}" text-anchor="middle" font-size="8" fill="#6b7686">${escapeHtml(date(step.date))}</text>` : ""}`;
    })
    .join("");
  const legend = `<g font-size="9" fill="#475569" direction="ltr"><rect x="${left}" y="10" width="8" height="8" rx="2" fill="#1d4ed8" /><text x="${left + 12}" y="17">${escapeHtml(labels.balance)}</text><rect x="${left + 80}" y="10" width="8" height="8" rx="2" fill="#15803d" /><text x="${left + 92}" y="17">${escapeHtml(labels.addition)}</text><rect x="${left + 160}" y="10" width="8" height="8" rx="2" fill="#dc2626" /><text x="${left + 172}" y="17">${escapeHtml(labels.deduction)}</text></g>`;
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(labels.waterfall)}" style="width:100%;height:auto;display:block">${legend}${zeroLine}${bars}</svg>`;
};

export function buildContactStatementHtml(report, { lang = "ar" } = {}) {
  const ar = lang === "ar";
  const labels = labelsFor(ar);
  const summary = report.summary;
  const money = (value) => formatAmount(value, report.currency);
  const date = (value) => (value ? dateLabel(value) : labels.none);
  const status = (key) => labels.statuses[key] || key;
  const table = (head, rows) =>
    `<table><thead><tr>${head
      .map((cell) => `<th>${escapeHtml(cell)}</th>`)
      .join("")}</tr></thead><tbody>${
      rows.length
        ? rows
            .map(
              (row) =>
                `<tr>${row
                  .map((cell) => `<td>${escapeHtml(cell)}</td>`)
                  .join("")}</tr>`,
            )
            .join("")
        : `<tr><td colspan="${head.length}">${escapeHtml(labels.none)}</td></tr>`
    }</tbody></table>`;
  const boxes = [
    [labels.to, money(summary.to), "good"],
    [labels.by, money(summary.by), "bad"],
    [labels.balance, money(summary.net), ""],
    [labels.totalDebt, money(summary.totalPrincipal), ""],
    [labels.totalPaid, money(summary.totalPaid), "good"],
    [labels.outstanding, money(summary.outstanding), ""],
    [labels.overdue, money(summary.overdueAmount), "bad"],
    [labels.dueSoon, money(summary.dueSoonAmount), ""],
    [labels.collectionRate, `${summary.collectionRate}%`, ""],
  ]
    .map(
      ([label, value, tone]) =>
        `<div class="box"><span class="muted">${escapeHtml(label)}</span><strong class="${tone}">${escapeHtml(value)}</strong></div>`,
    )
    .join("");
  const interval =
    summary.averagePaymentInterval == null
      ? labels.none
      : ar
        ? `${summary.averagePaymentInterval} يوم`
        : `${summary.averagePaymentInterval} days`;
  const onTime =
    summary.onTimeRate == null ? labels.none : `${summary.onTimeRate}%`;

  return `<!doctype html>
<html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(labels.title)} — ${escapeHtml(report.contact.name)}</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif; color: #1c2430; font-size: 12px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 18px 0 6px; }
  .muted { color: #6b7686; }
  .meta { margin: 8px 0 14px; line-height: 1.8; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .box { border: 1px solid #e3e6eb; border-radius: 8px; padding: 9px; }
  .box span { display: block; font-size: 10px; }
  .box strong { display: block; font-size: 16px; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  h2 { page-break-after: avoid; }
  th, td { border-bottom: 1px solid #e3e6eb; padding: 6px 4px; text-align: start; }
  th { background: #f5f6f8; font-weight: 700; }
  .good { color: #15803d; }
  .bad { color: #dc2626; }
  .chart { margin-top: 4px; border: 1px solid #e3e6eb; border-radius: 8px; padding: 6px; }
  .chart-hint { font-size: 10px; margin-top: 4px; }
  .note { margin-top: 18px; color: #6b7686; font-size: 10px; line-height: 1.7; }
</style>
</head>
<body>
<h1>${escapeHtml(labels.title)} — ${escapeHtml(report.contact.name)}</h1>
<div class="muted">${escapeHtml(labels.generated)}: ${escapeHtml(date(report.today))}</div>
<div class="meta">
  ${escapeHtml(labels.customer)}: ${escapeHtml(report.contact.name)}<br />
  ${report.contact.phone ? `${escapeHtml(labels.phone)}: ${escapeHtml(report.contact.phone)}<br />` : ""}
  ${escapeHtml(labels.currency)}: ${escapeHtml(report.currency)}<br />
  ${escapeHtml(labels.paymentsCount)}: ${summary.paymentCount} · ${escapeHtml(labels.debtsCount)}: ${summary.debtCount}<br />
  ${escapeHtml(labels.lastPayment)}: ${escapeHtml(date(summary.lastPaymentDate))} · ${escapeHtml(labels.averageInterval)}: ${escapeHtml(interval)}<br />
  ${escapeHtml(labels.onTimeRate)}: ${escapeHtml(onTime)} · ${escapeHtml(labels.nextDue)}: ${escapeHtml(date(summary.nextDue))}
</div>
<div class="grid">${boxes}</div>
<h2>${escapeHtml(labels.waterfall)}</h2>
<div class="chart">${buildWaterfallSvg(report, labels, money, date, ar)}</div>
<div class="muted chart-hint">${escapeHtml(labels.chartHint)}</div>
<h2>${escapeHtml(labels.debts)}</h2>
${table(
  [
    labels.date,
    labels.due,
    labels.description,
    labels.principal,
    labels.paid,
    labels.remaining,
    labels.status,
  ],
  report.debts.map((debt) => [
    date(debt.date),
    date(debt.due),
    debt.description,
    money(debt.principal),
    money(debt.paid),
    money(debt.balance),
    status(debt.status),
  ]),
)}
<h2>${escapeHtml(labels.payments)}</h2>
${table(
  [labels.date, labels.description, labels.amount, labels.balanceAfter],
  report.payments.map((payment) => [
    date(payment.date),
    payment.description,
    money(Math.abs(payment.amount)),
    money(payment.balance),
  ]),
)}
<div class="note">${escapeHtml(labels.note)}</div>
</body>
</html>`;
}
