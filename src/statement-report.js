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

const weekStartKey = (iso) => {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  const offset = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - offset);
  return date.toISOString().slice(0, 10);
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
        weekly: "الإحصائيات الأسبوعية",
        weeklyHint:
          "كل أسبوع في صف مستقل: الإضافات والخصومات وصافي الحركة والرصيد التراكمي.",
        paymentsGrid: "شبكة الدفعات",
        paymentsGridHint:
          "كل الدفعات في شبكة مكثفة على صفحة واحدة، مرتبة من الأحدث إلى الأقدم.",
        week: "الأسبوع",
        net: "الصافي",
        balanceAfterWeek: "الرصيد بعد الأسبوع",
        period: "المدة",
        density: "الكثافة",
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
        weekly: "Weekly statistics",
        weeklyHint:
          "Each week gets its own row: additions, deductions, net movement, and cumulative balance.",
        paymentsGrid: "Payments grid",
        paymentsGridHint:
          "All payments in one dense grid on a single page, newest first.",
        week: "Week",
        net: "Net",
        balanceAfterWeek: "Balance after week",
        period: "Period",
        density: "Density",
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
  const chartEvents = events;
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

  const weeklyMap = new Map();
  for (const entry of timeline) {
    if (!entry.date) continue;
    const key = weekStartKey(entry.date);
    if (!key) continue;
    const bucket = weeklyMap.get(key) || {
      start: key,
      end: addDaysKey(key, 6),
      additions: 0,
      deductions: 0,
      net: 0,
      payments: 0,
      debts: 0,
    };
    const amount = Number(entry.amount) || 0;
    if (amount >= 0) bucket.additions += amount;
    else bucket.deductions += -amount;
    bucket.net += amount;
    if (entry.type === "payment") bucket.payments += 1;
    if (entry.type === "debt") bucket.debts += 1;
    weeklyMap.set(key, bucket);
  }
  const weeklyKeys = [...weeklyMap.keys()].sort();
  const weekly = [];
  if (weeklyKeys.length) {
    const firstWeek = weeklyKeys[0];
    const lastWeek = weeklyKeys[weeklyKeys.length - 1];
    let cumulative = 0;
    let cursor = firstWeek;
    for (let guard = 0; cursor <= lastWeek && guard < 5200; guard += 1) {
      const bucket = weeklyMap.get(cursor) || {
        start: cursor,
        end: addDaysKey(cursor, 6),
        additions: 0,
        deductions: 0,
        net: 0,
        payments: 0,
        debts: 0,
      };
      cumulative = roundReport(cumulative + bucket.net);
      weekly.push({
        ...bucket,
        additions: roundReport(bucket.additions),
        deductions: roundReport(bucket.deductions),
        net: roundReport(bucket.net),
        balance: cumulative,
      });
      cursor = addDaysKey(cursor, 7);
    }
  }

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
    weekly,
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
  const width = 720;
  const rowHeight =
    steps.length > 160
      ? 14
      : steps.length > 80
        ? 20
        : steps.length > 40
          ? 26
          : steps.length > 20
            ? 32
            : 40;
  const top = 30;
  const bottom = 10;
  const barX = 300;
  const barWidth = 280;
  let min = 0;
  let max = 0;
  for (const step of steps) {
    min = Math.min(min, Number(step.start) || 0, Number(step.end) || 0);
    max = Math.max(max, Number(step.start) || 0, Number(step.end) || 0);
  }
  if (max - min < 0.005) {
    min -= 1;
    max += 1;
  }
  const padding = (max - min) * 0.08;
  min -= padding;
  max += padding;
  const x = (value) =>
    barX + (((Number(value) || 0) - min) / (max - min)) * barWidth;
  const zeroX = x(0);
  const height = top + steps.length * rowHeight + bottom;
  const zeroLine =
    min < 0 && max > 0
      ? `<line x1="${zeroX}" y1="${top}" x2="${zeroX}" y2="${height - bottom}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="4 4" />`
      : "";
  const rows = steps
    .map((step, index) => {
      const y = top + index * rowHeight;
      const startX = x(step.start);
      const endX = x(step.end);
      const left = Math.min(startX, endX);
      const bar = Math.max(2, Math.abs(endX - startX));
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
      const value =
        step.kind === "addition" && Number(step.value) > 0
          ? `+${money(step.value)}`
          : money(step.value);
      const labelX = ar ? width - 10 : 10;
      const dateAnchor = ar ? "end" : "start";
      const amountX = ar ? 10 : barX + barWidth + 8;
      return `<g><text x="${labelX}" y="${y + 15}" text-anchor="start" font-size="10" font-weight="700" fill="#1c2430" direction="${ar ? "rtl" : "ltr"}">${escapeHtml(truncateText(label, 24))}</text>${step.date ? `<text x="${labelX}" y="${y + 28}" text-anchor="${dateAnchor}" font-size="8" fill="#6b7686" direction="ltr">${escapeHtml(date(step.date))}</text>` : ""}<rect x="${left}" y="${y + 8}" width="${bar}" height="14" rx="3" fill="${color}" opacity="0.92" /><text x="${amountX}" y="${y + 19}" text-anchor="start" font-size="10" font-weight="700" fill="${color}" direction="ltr" unicode-bidi="isolate">${escapeHtml(value)}</text></g>`;
    })
    .join("");
  const legend = `<g font-size="9" fill="#475569" direction="ltr"><rect x="10" y="8" width="8" height="8" rx="2" fill="#1d4ed8" /><text x="22" y="15">${escapeHtml(labels.balance)}</text><rect x="90" y="8" width="8" height="8" rx="2" fill="#15803d" /><text x="102" y="15">${escapeHtml(labels.addition)}</text><rect x="170" y="8" width="8" height="8" rx="2" fill="#dc2626" /><text x="182" y="15">${escapeHtml(labels.deduction)}</text></g>`;
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(labels.waterfall)}" style="width:100%;height:auto;display:block">${legend}${zeroLine}${rows}</svg>`;
};

const buildWeeklySvg = (report, labels, money, date, ar) => {
  const weeks = report.weekly || [];
  if (!weeks.length) return "";
  const width = 720;
  const rowHeight = weeks.length > 60 ? 18 : weeks.length > 30 ? 22 : 28;
  const top = 28;
  const bottom = 10;
  const barX = 170;
  const barWidth = 360;
  let maxValue = 1;
  for (const week of weeks) {
    maxValue = Math.max(
      maxValue,
      Number(week.additions) || 0,
      Number(week.deductions) || 0,
    );
  }
  const height = top + weeks.length * rowHeight + bottom;
  const rows = weeks
    .map((week, index) => {
      const y = top + index * rowHeight;
      const additionWidth =
        ((Number(week.additions) || 0) / maxValue) * barWidth;
      const deductionWidth =
        ((Number(week.deductions) || 0) / maxValue) * barWidth;
      const labelX = ar ? width - 10 : 10;
      const anchor = ar ? "end" : "start";
      const netX = ar ? barX - 10 : barX + barWidth + 10;
      const netAnchor = ar ? "end" : "start";
      const balanceX = ar ? 10 : width - 10;
      const balanceAnchor = ar ? "start" : "end";
      return `<g><text x="${labelX}" y="${y + 12}" text-anchor="${anchor}" font-size="8" fill="#1c2430" direction="ltr">${escapeHtml(date(week.start))} — ${escapeHtml(date(week.end))}</text><rect x="${barX}" y="${y + 3}" width="${additionWidth}" height="6" rx="2" fill="#15803d" opacity="0.9" /><rect x="${barX}" y="${y + 10}" width="${deductionWidth}" height="6" rx="2" fill="#dc2626" opacity="0.9" /><text x="${netX}" y="${y + 12}" text-anchor="${netAnchor}" font-size="9" font-weight="700" fill="${week.net >= 0 ? "#15803d" : "#dc2626"}" direction="ltr" unicode-bidi="isolate">${escapeHtml(money(week.net))}</text><text x="${balanceX}" y="${y + 12}" text-anchor="${balanceAnchor}" font-size="9" fill="#1d4ed8" direction="ltr" unicode-bidi="isolate">${escapeHtml(money(week.balance))}</text></g>`;
    })
    .join("");
  const legend = `<g font-size="9" fill="#475569" direction="ltr"><rect x="10" y="8" width="8" height="8" rx="2" fill="#15803d" /><text x="22" y="15">${escapeHtml(labels.addition)}</text><rect x="90" y="8" width="8" height="8" rx="2" fill="#dc2626" /><text x="102" y="15">${escapeHtml(labels.deduction)}</text><text x="170" y="15" fill="#1d4ed8">${escapeHtml(labels.balanceAfterWeek)}</text></g>`;
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(labels.weekly)}" style="width:100%;height:auto;display:block">${legend}${rows}</svg>`;
};

export function buildContactStatementHtml(report, { lang = "ar" } = {}) {
  const ar = lang === "ar";
  const labels = labelsFor(ar);
  const summary = report.summary;
  const money = (value) => formatAmount(value, report.currency);
  const date = (value) => (value ? dateLabel(value) : labels.none);
  const status = (key) => labels.statuses[key] || key;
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
  const maxPayment = report.payments.reduce(
    (max, payment) => Math.max(max, Math.abs(Number(payment.amount) || 0)),
    1,
  );
  const paymentColumns =
    report.payments.length > 80
      ? 5
      : report.payments.length > 45
        ? 4
        : report.payments.length > 20
          ? 3
          : 2;
  const debtCards = report.debts.length
    ? report.debts
        .map(
          (debt) =>
            `<article class="data-card"><div class="card-head"><strong>${escapeHtml(debt.description)}</strong><span class="badge ${escapeHtml(debt.status)}">${escapeHtml(status(debt.status))}</span></div><div class="kv"><span>${escapeHtml(labels.date)}</span><b>${escapeHtml(date(debt.date))}</b></div><div class="kv"><span>${escapeHtml(labels.due)}</span><b>${escapeHtml(date(debt.due))}</b></div><div class="kv"><span>${escapeHtml(labels.principal)}</span><b>${escapeHtml(money(debt.principal))}</b></div><div class="kv"><span>${escapeHtml(labels.paid)}</span><b>${escapeHtml(money(debt.paid))}</b></div><div class="kv"><span>${escapeHtml(labels.remaining)}</span><b>${escapeHtml(money(debt.balance))}</b></div></article>`,
        )
        .join("")
    : `<div class="empty">${escapeHtml(labels.none)}</div>`;
  const paymentCards = report.payments.length
    ? report.payments
        .map((payment) => {
          const width = Math.max(
            4,
            Math.round(
              (Math.abs(Number(payment.amount) || 0) / maxPayment) * 100,
            ),
          );
          return `<article class="payment-card"><div class="payment-top"><b>${escapeHtml(date(payment.date))}</b><strong>${escapeHtml(money(Math.abs(payment.amount)))}</strong></div><div class="payment-desc">${escapeHtml(payment.description)}</div><div class="kv"><span>${escapeHtml(labels.balanceAfter)}</span><b>${escapeHtml(money(payment.balance))}</b></div><div class="payment-bar"><span style="width:${width}%"></span></div></article>`;
        })
        .join("")
    : `<div class="empty">${escapeHtml(labels.none)}</div>`;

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
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .box { border: 1px solid #e3e6eb; border-radius: 8px; padding: 8px; page-break-inside: avoid; }
  .box span { display: block; font-size: 10px; }
  .box strong { display: block; font-size: 15px; margin-top: 3px; }
  h2 { page-break-after: avoid; }
  .good { color: #15803d; }
  .bad { color: #dc2626; }
  .chart-card { margin-top: 4px; border: 1px solid #e3e6eb; border-radius: 8px; padding: 8px; page-break-inside: avoid; }
  .chart-block + .chart-block { border-top: 1px solid #e3e6eb; margin-top: 10px; padding-top: 8px; }
  .chart-title { font-size: 11px; font-weight: 800; margin-bottom: 4px; }
  .chart-hint { font-size: 9px; margin-top: 4px; color: #6b7686; }
  .card-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin-top: 6px; }
  .data-card { border: 1px solid #e3e6eb; border-radius: 8px; padding: 8px; page-break-inside: avoid; break-inside: avoid; }
  .card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; margin-bottom: 4px; }
  .card-head strong { font-size: 11px; line-height: 1.35; }
  .badge { border-radius: 999px; background: #f1f5f9; color: #334155; font-size: 8px; padding: 1px 5px; white-space: nowrap; }
  .badge.overdue { background: #fee2e2; color: #b91c1c; }
  .badge.dueSoon { background: #fef3c7; color: #92400e; }
  .badge.settled { background: #dcfce7; color: #166534; }
  .badge.writtenOff { background: #e2e8f0; color: #475569; }
  .kv { display: flex; justify-content: space-between; gap: 8px; font-size: 9px; padding: 2px 0; border-bottom: 1px dashed #eef0f3; }
  .kv:last-child { border-bottom: 0; }
  .kv span { color: #6b7686; }
  .kv b { font-weight: 700; }
  .empty { border: 1px dashed #cbd5e1; border-radius: 8px; padding: 10px; text-align: center; color: #6b7686; }
  .payments-page { page-break-before: always; }
  .payment-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; margin-top: 5px; page-break-inside: avoid; break-inside: avoid; }
  .payment-card { border: 1px solid #e3e6eb; border-radius: 7px; padding: 6px; font-size: 9px; page-break-inside: avoid; break-inside: avoid; }
  .payment-top { display: flex; justify-content: space-between; gap: 6px; }
  .payment-desc { margin: 3px 0; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .payment-bar { height: 3px; background: #e2e8f0; border-radius: 2px; margin-top: 4px; }
  .payment-bar span { display: block; height: 100%; background: #15803d; border-radius: 2px; }
  .payment-grid.dense { gap: 3px; }
  .payment-grid.dense .payment-card { padding: 4px; font-size: 8px; }
  .payment-grid.dense .payment-top { font-size: 8px; }
  .payment-grid.dense .payment-desc { font-size: 7px; margin: 2px 0; }
  .payment-grid.dense .kv { font-size: 7px; padding: 1px 0; }
  .payment-grid.dense .payment-bar { height: 2px; margin-top: 3px; }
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
  ${escapeHtml(labels.onTimeRate)}: ${escapeHtml(onTime)} · ${escapeHtml(labels.nextDue)}: ${escapeHtml(date(summary.nextDue))}<br />
  ${escapeHtml(labels.period)}: ${escapeHtml(date(summary.firstDate))} — ${escapeHtml(date(summary.lastActivityDate))} · ${escapeHtml(labels.density)}: ${summary.debtCount + summary.paymentCount}
</div>
<div class="grid">${boxes}</div>
<h2>${escapeHtml(labels.waterfall)}</h2>
<div class="chart-card">
  <div class="chart-block">
    <div class="chart-title">${escapeHtml(labels.waterfall)}</div>
    ${buildWaterfallSvg(report, labels, money, date, ar)}
    <div class="chart-hint">${escapeHtml(labels.chartHint)}</div>
  </div>
  <div class="chart-block">
    <div class="chart-title">${escapeHtml(labels.weekly)}</div>
    ${buildWeeklySvg(report, labels, money, date, ar)}
    <div class="chart-hint">${escapeHtml(labels.weeklyHint)}</div>
  </div>
</div>
<h2>${escapeHtml(labels.debts)}</h2>
<div class="card-grid">${debtCards}</div>
<section class="${report.payments.length ? "payments-page" : ""}">
  <h2>${escapeHtml(labels.payments)}</h2>
  <div class="chart-title">${escapeHtml(labels.paymentsGrid)}</div>
  <div class="chart-hint">${escapeHtml(labels.paymentsGridHint)}</div>
  <div class="payment-grid${paymentColumns > 2 ? " dense" : ""}" style="grid-template-columns:repeat(${paymentColumns},minmax(0,1fr))">${paymentCards}</div>
</section>
<div class="note">${escapeHtml(labels.note)}</div>
</body>
</html>`;
}
