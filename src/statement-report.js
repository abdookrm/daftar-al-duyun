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
        print: "طباعة / حفظ PDF",
        printHint:
          "لفعّل الألوان في ملف PDF اختر «رسومات الخلفية» في نافذة الطباعة.",
        waterfall: "دائرة حركة الرصيد",
        chartHint:
          "تبدأ الدائرة من رصيد البداية عند الأعلى وتنتهي برصيد النهاية بعد دورة كاملة. تظهر الدفعات حول المحيط الخارجي، والتفاصيل الكاملة في جدول الدفعات.",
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
        print: "Print / Save PDF",
        printHint:
          "Enable background graphics in the print dialog for full color.",
        waterfall: "Balance movement circle",
        chartHint:
          "The circle starts at the opening balance at the top and ends at the closing balance after a full turn. Payments appear around the outer ring, with full details in the payments table.",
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
    if (status === "writtenOff") {
      const writeOffDate = isoDateKey(debt.writeOff?.date) || today;
      const adjustment = roundReport(-running);
      if (Math.abs(adjustment) >= 0.005) {
        running = 0;
        entries.push({
          date: writeOffDate,
          type: "writeOff",
          description: lang === "ar" ? "إعدام الدين" : "Debt written off",
          amount: adjustment,
          balance: running,
        });
      }
      writtenOffCount += 1;
      if (
        writeOffDate &&
        (!lastActivityDate || writeOffDate > lastActivityDate)
      )
        lastActivityDate = writeOffDate;
    } else if (status === "settled") settledCount += 1;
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
      type: event.type,
      paymentId: event.paymentId || 0,
      debtId: event.debtId || 0,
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

const buildCircularBalanceSvg = (report, labels, money, date, ar) => {
  const steps = report.waterfall?.steps || [];
  if (steps.length < 2) return "";
  const width = 720;
  const height = 500;
  const cx = width / 2;
  const cy = 244;
  const rMin = 92;
  const rMax = 174;
  const events = steps.slice(1, -1);
  const opening = steps[0];
  const closing = steps[steps.length - 1];
  const balances = [
    Number(opening.value) || 0,
    ...events.map((step) => Number(step.end) || 0),
    Number(closing.value) || 0,
  ];
  let min = Math.min(...balances);
  let max = Math.max(...balances);
  if (max - min < 0.005) {
    min -= 1;
    max += 1;
  }
  const padding = (max - min) * 0.12;
  min -= padding;
  max += padding;
  const radiusFor = (value) =>
    rMin + (((Number(value) || 0) - min) / (max - min)) * (rMax - rMin);
  const angleFor = (index) => -90 + ((index + 1) / (events.length + 1)) * 360;
  const point = (angle, value) => {
    const radians = (angle * Math.PI) / 180;
    const radius = radiusFor(value);
    return {
      x: cx + radius * Math.cos(radians),
      y: cy + radius * Math.sin(radians),
    };
  };
  const openingPoint = point(-90, opening.value);
  const closingPoint = point(270, closing.value);
  const grid = [0.25, 0.5, 0.75, 1]
    .map((ratio) => {
      const radius = rMin + (rMax - rMin) * ratio;
      return `<circle cx="${cx}" cy="${cy}" r="${radius.toFixed(1)}" fill="none" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3 5" />`;
    })
    .join("");
  const zeroRing =
    min < 0 && max > 0
      ? `<circle cx="${cx}" cy="${cy}" r="${radiusFor(0).toFixed(1)}" fill="none" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="2 4" />`
      : "";
  let previousAngle = -90;
  let previousValue = Number(opening.value) || 0;
  const segments = [];
  for (let index = 0; index < events.length; index += 1) {
    const step = events[index];
    const angle = angleFor(index);
    const from = point(previousAngle, previousValue);
    const to = point(angle, step.end);
    const color = step.kind === "deduction" ? "#dc2626" : "#15803d";
    segments.push(
      `<line x1="${from.x.toFixed(1)}" y1="${from.y.toFixed(1)}" x2="${to.x.toFixed(1)}" y2="${to.y.toFixed(1)}" stroke="${color}" stroke-width="2.4" stroke-linecap="round" />`,
    );
    segments.push(
      `<circle cx="${to.x.toFixed(1)}" cy="${to.y.toFixed(1)}" r="2.2" fill="${color}" />`,
    );
    previousAngle = angle;
    previousValue = Number(step.end) || 0;
  }
  segments.push(
    `<line x1="${point(previousAngle, previousValue).x.toFixed(1)}" y1="${point(previousAngle, previousValue).y.toFixed(1)}" x2="${closingPoint.x.toFixed(1)}" y2="${closingPoint.y.toFixed(1)}" stroke="#1d4ed8" stroke-width="2.4" stroke-linecap="round" />`,
  );
  const rawPaymentSteps = events
    .map((step, index) => ({ ...step, index }))
    .filter((step) => step.type === "payment");
  const isTopSector = (angle) => {
    const normalized = ((angle % 360) + 360) % 360;
    return normalized > 220 && normalized < 320;
  };
  const paymentSteps = rawPaymentSteps.filter(
    (step) => !isTopSector(angleFor(step.index)),
  );
  const maxCallouts = 12;
  const calloutSteps =
    paymentSteps.length <= maxCallouts
      ? paymentSteps
      : Array.from({ length: maxCallouts }, (_, index) => {
          const position = Math.round(
            (index * (paymentSteps.length - 1)) / (maxCallouts - 1),
          );
          return paymentSteps[position];
        });
  const callouts = calloutSteps
    .map((step, calloutIndex) => {
      const angle = angleFor(step.index);
      const radians = (angle * Math.PI) / 180;
      const from = point(angle, step.end);
      const labelRadius = rMax + 28 + (calloutIndex % 2) * 17;
      const label = {
        x: cx + labelRadius * Math.cos(radians),
        y: cy + labelRadius * Math.sin(radians),
      };
      const anchor =
        Math.abs(Math.cos(radians)) < 0.24
          ? "middle"
          : Math.cos(radians) > 0
            ? "start"
            : "end";
      const color = step.kind === "deduction" ? "#b91c1c" : "#166534";
      const amount =
        step.kind === "addition" ? `+${money(step.value)}` : money(step.value);
      return `<g><line x1="${from.x.toFixed(1)}" y1="${from.y.toFixed(1)}" x2="${label.x.toFixed(1)}" y2="${label.y.toFixed(1)}" stroke="${color}" stroke-width="0.9" opacity="0.55" /><text x="${label.x.toFixed(1)}" y="${(label.y - 3).toFixed(1)}" text-anchor="${anchor}" font-size="8" fill="#64748b" direction="ltr">${escapeHtml(date(step.date))}</text><text x="${label.x.toFixed(1)}" y="${(label.y + 8).toFixed(1)}" text-anchor="${anchor}" font-size="9" font-weight="700" fill="${color}" direction="ltr" unicode-bidi="isolate">${escapeHtml(amount)}</text></g>`;
    })
    .join("");
  const hiddenPayments = Math.max(
    0,
    rawPaymentSteps.length - calloutSteps.length,
  );
  const legendY = height - 12;
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(labels.waterfall)}" style="width:100%;height:auto;display:block;max-height:132mm">${grid}${zeroRing}${segments.join("")}${callouts}<circle cx="${openingPoint.x.toFixed(1)}" cy="${openingPoint.y.toFixed(1)}" r="5" fill="#1d4ed8" stroke="#ffffff" stroke-width="2" /><circle cx="${closingPoint.x.toFixed(1)}" cy="${closingPoint.y.toFixed(1)}" r="5" fill="#0f172a" stroke="#ffffff" stroke-width="2" /><text x="${cx}" y="${cy - 7}" text-anchor="middle" font-size="10" fill="#64748b" direction="${ar ? "rtl" : "ltr"}">${escapeHtml(labels.closing)}</text><text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="21" font-weight="800" fill="#0f172a" direction="ltr" unicode-bidi="isolate">${escapeHtml(money(closing.value))}</text><text x="${cx}" y="${cy + 31}" text-anchor="middle" font-size="8" fill="#64748b" direction="ltr" unicode-bidi="isolate">${escapeHtml(money(opening.value))} → ${escapeHtml(money(closing.value))}</text><g font-size="8" fill="#475569" direction="ltr"><circle cx="20" cy="${legendY - 3}" r="4" fill="#1d4ed8" /><text x="30" y="${legendY}">${escapeHtml(labels.opening)}</text><circle cx="105" cy="${legendY - 3}" r="4" fill="#15803d" /><text x="115" y="${legendY}">${escapeHtml(labels.addition)}</text><circle cx="190" cy="${legendY - 3}" r="4" fill="#dc2626" /><text x="200" y="${legendY}">${escapeHtml(labels.deduction)}</text><circle cx="285" cy="${legendY - 3}" r="4" fill="#0f172a" /><text x="295" y="${legendY}">${escapeHtml(labels.closing)}</text>${hiddenPayments ? `<text x="${width - 10}" y="${legendY}" text-anchor="end" font-size="8" fill="#64748b">${escapeHtml(ar ? `+${hiddenPayments} دفعة في الجدول` : `+${hiddenPayments} payments in table`)}</text>` : ""}</g></svg>`;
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
        `<div class="box"><span class="muted">${escapeHtml(label)}</span><strong class="${tone}" dir="ltr">${escapeHtml(value)}</strong></div>`,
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
  const debtRows = report.debts.length
    ? report.debts
        .map(
          (debt) =>
            `<tr><td>${escapeHtml(date(debt.date))}</td><td>${escapeHtml(date(debt.due))}</td><td>${escapeHtml(debt.description)}</td><td class="num">${escapeHtml(money(debt.principal))}</td><td class="num">${escapeHtml(money(debt.paid))}</td><td class="num">${escapeHtml(money(debt.balance))}</td><td><span class="badge ${escapeHtml(debt.status)}">${escapeHtml(status(debt.status))}</span></td></tr>`,
        )
        .join("")
    : `<tr><td colspan="7" class="empty">${escapeHtml(labels.none)}</td></tr>`;
  const paymentRows = report.payments.length
    ? report.payments
        .map(
          (payment) =>
            `<tr><td>${escapeHtml(date(payment.date))}</td><td>${escapeHtml(payment.description || labels.none)}</td><td class="num">${escapeHtml(money(payment.amount))}</td><td class="num">${escapeHtml(money(payment.balance))}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="empty">${escapeHtml(labels.none)}</td></tr>`;

  return `<!doctype html>
<html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(labels.title)} — ${escapeHtml(report.contact.name)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  :root { color-scheme: light; }
  @media screen {
    html { background: #e5e7eb; display: flex; justify-content: center; }
    body { width: 210mm; max-width: 100%; margin: 16px 0; padding: 12mm; background: #ffffff; box-shadow: 0 8px 30px rgba(15,23,42,0.16); }
  }
  @media print {
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .preview-actions { display: none !important; }
  }
  .preview-actions { position: fixed; right: 18px; bottom: 18px; z-index: 99; display: flex; align-items: center; gap: 8px; max-width: calc(100vw - 36px); padding: 8px 12px; border-radius: 999px; background: rgba(15,23,42,0.92); color: #ffffff; font-size: 10px; box-shadow: 0 8px 24px rgba(15,23,42,0.25); }
  .preview-actions button { border: 0; border-radius: 999px; padding: 6px 11px; background: #ffffff; color: #0f172a; font: inherit; font-weight: 800; cursor: pointer; white-space: nowrap; }
  .preview-actions span { line-height: 1.35; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif; color: #1c2430; font-size: 10.5px; line-height: 1.45; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h1 { font-size: 20px; margin: 0 0 3px; }
  h2 { font-size: 13px; margin: 12px 0 5px; page-break-after: avoid; }
  .muted { color: #64748b; }
  .meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px 14px; font-size: 9.5px; margin: 6px 0 8px; line-height: 1.55; }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 5px; }
  .box { border: 1px solid #e3e6eb; border-radius: 7px; padding: 5px 7px; page-break-inside: avoid; }
  .box span { display: block; font-size: 8.5px; }
  .box strong { display: block; font-size: 12.5px; margin-top: 1px; }
  .good { color: #15803d; }
  .bad { color: #dc2626; }
  .chart-card { border: 1px solid #e3e6eb; border-radius: 8px; padding: 5px 7px 2px; margin-top: 2px; page-break-inside: avoid; break-inside: avoid; }
  .chart-title { font-size: 10px; font-weight: 800; margin-bottom: 1px; }
  .chart-hint { font-size: 8px; color: #64748b; margin-top: 1px; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8.5px; }
  thead { display: table-header-group; }
  th { background: #f8fafc; color: #475569; font-weight: 700; padding: 3px 4px; border-bottom: 1px solid #dbe2ea; text-align: right; }
  td { padding: 3px 4px; border-bottom: 1px solid #eef0f3; vertical-align: top; word-break: break-word; }
  tr { page-break-inside: avoid; break-inside: avoid; }
  td.num { font-variant-numeric: tabular-nums; direction: ltr; text-align: right; white-space: nowrap; }
  .badge { border-radius: 999px; background: #f1f5f9; color: #334155; font-size: 7.5px; padding: 1px 5px; white-space: nowrap; }
  .badge.overdue { background: #fee2e2; color: #b91c1c; }
  .badge.dueSoon { background: #fef3c7; color: #92400e; }
  .badge.settled { background: #dcfce7; color: #166534; }
  .badge.writtenOff { background: #e2e8f0; color: #475569; }
  .empty { text-align: center; color: #64748b; padding: 8px; }
  .note { margin-top: 12px; color: #64748b; font-size: 8.5px; line-height: 1.6; }
</style>
</head>
<body>
<div class="preview-actions"><button type="button" onclick="window.print()">${escapeHtml(labels.print)}</button><span>${escapeHtml(labels.printHint)}</span></div>
<h1>${escapeHtml(labels.title)} — ${escapeHtml(report.contact.name)}</h1>
<div class="muted">${escapeHtml(labels.generated)}: ${escapeHtml(date(report.today))}</div>
<div class="meta">
  <div>${escapeHtml(labels.customer)}: ${escapeHtml(report.contact.name)}</div>
  <div>${report.contact.phone ? `${escapeHtml(labels.phone)}: ${escapeHtml(report.contact.phone)}` : ""}</div>
  <div>${escapeHtml(labels.currency)}: ${escapeHtml(report.currency)}</div>
  <div>${escapeHtml(labels.paymentsCount)}: ${summary.paymentCount} · ${escapeHtml(labels.debtsCount)}: ${summary.debtCount}</div>
  <div>${escapeHtml(labels.lastPayment)}: ${escapeHtml(date(summary.lastPaymentDate))} · ${escapeHtml(labels.averageInterval)}: ${escapeHtml(interval)}</div>
  <div>${escapeHtml(labels.onTimeRate)}: ${escapeHtml(onTime)} · ${escapeHtml(labels.nextDue)}: ${escapeHtml(date(summary.nextDue))}</div>
  <div>${escapeHtml(labels.period)}: ${escapeHtml(date(summary.firstDate))} — ${escapeHtml(date(summary.lastActivityDate))}</div>
</div>
<div class="grid">${boxes}</div>
<h2>${escapeHtml(labels.waterfall)}</h2>
<div class="chart-card">
  ${buildCircularBalanceSvg(report, labels, money, date, ar)}
  <div class="chart-hint">${escapeHtml(labels.chartHint)}</div>
</div>
<h2>${escapeHtml(labels.debts)}</h2>
<table class="data-table">
  <colgroup><col style="width:11%" /><col style="width:11%" /><col style="width:33%" /><col style="width:12%" /><col style="width:11%" /><col style="width:11%" /><col style="width:11%" /></colgroup>
  <thead><tr><th>${escapeHtml(labels.date)}</th><th>${escapeHtml(labels.due)}</th><th>${escapeHtml(labels.description)}</th><th>${escapeHtml(labels.principal)}</th><th>${escapeHtml(labels.paid)}</th><th>${escapeHtml(labels.remaining)}</th><th>${escapeHtml(labels.status)}</th></tr></thead>
  <tbody>${debtRows}</tbody>
</table>
<h2>${escapeHtml(labels.payments)}</h2>
<table class="data-table">
  <colgroup><col style="width:14%" /><col style="width:46%" /><col style="width:20%" /><col style="width:20%" /></colgroup>
  <thead><tr><th>${escapeHtml(labels.date)}</th><th>${escapeHtml(labels.description)}</th><th>${escapeHtml(labels.amount)}</th><th>${escapeHtml(labels.balanceAfter)}</th></tr></thead>
  <tbody>${paymentRows}</tbody>
</table>
<div class="note">${escapeHtml(labels.note)}</div>
</body>
</html>`;
}
