export const MINIAPP_FORMAT = "daftar-al-duyun-miniapp";
export const MINIAPP_VERSION = 1;

const number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const round = (value) => Math.round(number(value) * 100) / 100;

const dateKey = (value) => {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value || ""));
  return match ? match[1] : "";
};

const monthKey = (value) => {
  const key = dateKey(value);
  return key ? key.slice(0, 7) : "";
};

const sourceIso = (value) => {
  if (!value) return "";
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) {
    const date = new Date(numeric < 1e12 ? numeric * 1000 : numeric);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString();
};

const addDays = (iso, days) => {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const daysBetween = (from, to) => {
  const left = Date.parse(`${from}T00:00:00Z`);
  const right = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return 0;
  return Math.floor((right - left) / 86400000);
};

const maskPhone = (value) => {
  const raw = String(value || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length <= 4) return "•".repeat(digits.length);
  return `${raw.startsWith("+") ? "+" : ""}${"•".repeat(
    Math.max(0, digits.length - 4),
  )}${digits.slice(-4)}`;
};

const emptyAging = () => ({
  current: { count: 0, amount: 0 },
  d1_30: { count: 0, amount: 0 },
  d31_60: { count: 0, amount: 0 },
  d61_90: { count: 0, amount: 0 },
  d90_plus: { count: 0, amount: 0 },
  noDue: { count: 0, amount: 0 },
});

const agingBucket = (due, today) => {
  if (!due) return "noDue";
  const days = daysBetween(due, today);
  if (days <= 0) return "current";
  if (days <= 30) return "d1_30";
  if (days <= 60) return "d31_60";
  if (days <= 90) return "d61_90";
  return "d90_plus";
};

const addAging = (aging, bucket, amount) => {
  aging[bucket].count += 1;
  aging[bucket].amount = round(aging[bucket].amount + amount);
};

const monthRange = (today, count = 12) => {
  const base = new Date(`${today}T00:00:00Z`);
  const months = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth() - index, 1),
    );
    months.push(date.toISOString().slice(0, 7));
  }
  return months;
};

export function buildMiniAppDataset(
  state,
  { source = {}, generatedAt = new Date().toISOString() } = {},
) {
  if (
    !state ||
    !Array.isArray(state.contacts) ||
    !Array.isArray(state.debts) ||
    !Array.isArray(state.pays)
  )
    throw new Error("ملف النسخة الاحتياطية لا يحتوي بيانات دفتر الديون.");

  const today = dateKey(generatedAt) || new Date().toISOString().slice(0, 10);
  const contacts = state.contacts;
  const debts = state.debts;
  const pays = state.pays;
  const contactById = new Map(
    contacts.map((contact) => [String(contact?.id ?? ""), contact]),
  );

  const paidByDebt = new Map();
  const paymentCountByDebt = new Map();
  const lastPaymentByDebt = new Map();
  for (const payment of pays) {
    const key = String(payment?.d ?? "");
    const amount = number(payment?.a);
    paidByDebt.set(key, (paidByDebt.get(key) || 0) + amount);
    paymentCountByDebt.set(key, (paymentCountByDebt.get(key) || 0) + 1);
    const at = dateKey(payment?.dt) || dateKey(payment?.at);
    if (at > (lastPaymentByDebt.get(key) || ""))
      lastPaymentByDebt.set(key, at);
  }

  const normalizedDebts = debts.map((debt) => {
    const id = String(debt?.id ?? "");
    const contactId = String(debt?.c ?? "");
    const contact = contactById.get(contactId);
    const principal = Math.abs(number(debt?.ao));
    const paidRaw = paidByDebt.get(id) || 0;
    const writeOffDate = dateKey(debt?.writeOff?.date);
    const writeOff = Boolean(
      debt?.writeOff && (!writeOffDate || writeOffDate <= today),
    );
    const balanceBeforeWriteOff = Math.max(
      0,
      round(number(debt?.ao) + paidRaw),
    );
    const balance = writeOff ? 0 : balanceBeforeWriteOff;
    const settled = Boolean(debt?.settled) || writeOff || balance < 0.005;
    const due = dateKey(debt?.due);
    const incurred = dateKey(debt?.di);
    const status = writeOff
      ? "writtenOff"
      : settled
        ? "settled"
        : due && due < today
          ? "overdue"
          : due && due <= addDays(today, 7)
            ? "dueSoon"
            : "open";
    return {
      id,
      contactId,
      contactName: String(contact?.n || ""),
      side: debt?.debtor ? "to" : "by",
      description: String(debt?.desc || ""),
      principal: round(principal),
      paid: round(Math.max(0, principal - balanceBeforeWriteOff)),
      balance: round(balance),
      due,
      incurred,
      closed: dateKey(debt?.closed),
      writeOffDate,
      status,
      paymentCount: paymentCountByDebt.get(id) || 0,
      lastPaymentAt: lastPaymentByDebt.get(id) || "",
    };
  });

  const debtByIdNormalized = new Map(
    normalizedDebts.map((debt) => [debt.id, debt]),
  );

  const normalizedPayments = pays
    .map((payment) => {
      const debt = debtByIdNormalized.get(String(payment?.d ?? ""));
      const contact = debt ? contactById.get(debt.contactId) : null;
      const amount = number(payment?.a);
      return {
        id: String(payment?.id ?? ""),
        debtId: String(payment?.d ?? ""),
        contactId: String(contact?.id ?? debt?.contactId ?? ""),
        contactName: String(contact?.n || debt?.contactName || ""),
        side: debt?.side || "",
        amount: round(amount),
        absoluteAmount: round(Math.abs(amount)),
        date: dateKey(payment?.dt) || dateKey(payment?.at),
        note: String(payment?.n || payment?.r || ""),
        type: Number.isFinite(Number(payment?.ty))
          ? Number(payment?.ty)
          : null,
      };
    })
    .sort(
      (left, right) =>
        String(right.date).localeCompare(String(left.date)) ||
        String(right.id).localeCompare(String(left.id)),
    );

  const contactStats = new Map(
    contacts.map((contact) => [
      String(contact?.id ?? ""),
      {
        id: String(contact?.id ?? ""),
        name: String(contact?.n || ""),
        phone: maskPhone(contact?.ph),
        toMe: 0,
        byMe: 0,
        net: 0,
        debtCount: 0,
        openCount: 0,
        settledCount: 0,
        writtenOffCount: 0,
        overdueCount: 0,
        overdueAmount: 0,
        principal: 0,
        paid: 0,
        lastDebtAt: "",
        lastPaymentAt: "",
      },
    ]),
  );

  const summary = {
    owedToMe: 0,
    owedByMe: 0,
    net: 0,
    principalToMe: 0,
    principalByMe: 0,
    writtenOffToMe: 0,
    writtenOffByMe: 0,
    paymentsIn: 0,
    paymentsOut: 0,
    overdueToMe: 0,
    overdueByMe: 0,
    dueSoonToMe: 0,
    dueSoonByMe: 0,
    totalPrincipal: 0,
    totalPaid: 0,
    collectionRate: 0,
    averageOpenDebt: 0,
  };

  const counts = {
    contacts: contacts.length,
    debts: debts.length,
    payments: pays.length,
    open: 0,
    settled: 0,
    writtenOff: 0,
    overdue: 0,
    dueSoon: 0,
    transactions: debts.length + pays.length,
  };

  const aging = {
    to: emptyAging(),
    by: emptyAging(),
    total: emptyAging(),
  };

  for (const debt of normalizedDebts) {
    summary.totalPaid = round(summary.totalPaid + debt.paid);
    const stats = contactStats.get(debt.contactId);
    if (stats) {
      stats.debtCount += 1;
      stats.principal = round(stats.principal + debt.principal);
      stats.paid = round(stats.paid + debt.paid);
      if (debt.incurred > stats.lastDebtAt) stats.lastDebtAt = debt.incurred;
      if (debt.lastPaymentAt > stats.lastPaymentAt)
        stats.lastPaymentAt = debt.lastPaymentAt;
      if (debt.side === "to") stats.toMe = round(stats.toMe + debt.balance);
      else stats.byMe = round(stats.byMe + debt.balance);
      stats.net = round(stats.toMe - stats.byMe);
      if (debt.status === "settled" || debt.status === "writtenOff")
        stats.settledCount += 1;
      if (debt.status === "writtenOff") stats.writtenOffCount += 1;
      if (debt.status === "overdue") {
        stats.overdueCount += 1;
        stats.overdueAmount = round(stats.overdueAmount + debt.balance);
      }
      if (
        debt.status === "open" ||
        debt.status === "dueSoon" ||
        debt.status === "overdue"
      )
        stats.openCount += 1;
    }

    if (debt.side === "to") {
      summary.owedToMe = round(summary.owedToMe + debt.balance);
      summary.principalToMe = round(summary.principalToMe + debt.principal);
      if (debt.status === "writtenOff")
        summary.writtenOffToMe = round(
          summary.writtenOffToMe + debt.principal,
        );
      if (debt.status === "overdue")
        summary.overdueToMe = round(summary.overdueToMe + debt.balance);
      if (debt.status === "dueSoon")
        summary.dueSoonToMe = round(summary.dueSoonToMe + debt.balance);
    } else {
      summary.owedByMe = round(summary.owedByMe + debt.balance);
      summary.principalByMe = round(summary.principalByMe + debt.principal);
      if (debt.status === "writtenOff")
        summary.writtenOffByMe = round(
          summary.writtenOffByMe + debt.principal,
        );
      if (debt.status === "overdue")
        summary.overdueByMe = round(summary.overdueByMe + debt.balance);
      if (debt.status === "dueSoon")
        summary.dueSoonByMe = round(summary.dueSoonByMe + debt.balance);
    }

    if (debt.status === "writtenOff") counts.writtenOff += 1;
    else if (debt.status === "settled") counts.settled += 1;
    else {
      counts.open += 1;
      if (debt.status === "overdue") counts.overdue += 1;
      if (debt.status === "dueSoon") counts.dueSoon += 1;
      const bucket = agingBucket(debt.due, today);
      addAging(aging[debt.side], bucket, debt.balance);
      addAging(aging.total, bucket, debt.balance);
    }
  }

  for (const payment of normalizedPayments) {
    if (payment.amount > 0) summary.paymentsIn = round(
      summary.paymentsIn + payment.amount,
    );
    else if (payment.amount < 0)
      summary.paymentsOut = round(
        summary.paymentsOut + Math.abs(payment.amount),
      );
  }

  summary.net = round(summary.owedToMe - summary.owedByMe);
  summary.totalPrincipal = round(
    summary.principalToMe + summary.principalByMe,
  );
  summary.collectionRate =
    summary.totalPrincipal > 0
      ? round((summary.totalPaid / summary.totalPrincipal) * 100)
      : 0;
  summary.averageOpenDebt =
    counts.open > 0
      ? round((summary.owedToMe + summary.owedByMe) / counts.open)
      : 0;

  const months = monthRange(today);
  const monthly = months.map((month) => ({
    month,
    newToMe: 0,
    newByMe: 0,
    newCount: 0,
    paymentsIn: 0,
    paymentsOut: 0,
    paymentCount: 0,
  }));
  const monthlyByKey = new Map(monthly.map((entry) => [entry.month, entry]));
  for (const debt of normalizedDebts) {
    const entry = monthlyByKey.get(monthKey(debt.incurred));
    if (!entry) continue;
    entry.newCount += 1;
    if (debt.side === "to") entry.newToMe = round(entry.newToMe + debt.principal);
    else entry.newByMe = round(entry.newByMe + debt.principal);
  }
  for (const payment of normalizedPayments) {
    const entry = monthlyByKey.get(monthKey(payment.date));
    if (!entry) continue;
    entry.paymentCount += 1;
    if (payment.amount > 0)
      entry.paymentsIn = round(entry.paymentsIn + payment.amount);
    else entry.paymentsOut = round(entry.paymentsOut + Math.abs(payment.amount));
  }

  const contactList = [...contactStats.values()].sort(
    (left, right) =>
      Math.abs(right.net) - Math.abs(left.net) ||
      left.name.localeCompare(right.name, "ar"),
  );

  const missingContacts = normalizedDebts.filter(
    (debt) => !contactById.has(debt.contactId),
  ).length;
  const orphanPayments = normalizedPayments.filter(
    (payment) => !debtByIdNormalized.has(payment.debtId),
  ).length;

  return {
    format: MINIAPP_FORMAT,
    version: MINIAPP_VERSION,
    schemaVersion: Number(state.schemaVersion) || 1,
    generatedAt,
    currency: String(state.settings?.currency || ""),
    source: {
      messageId: String(source.messageId || ""),
      fileName: String(source.fileName || ""),
      date: String(source.date || ""),
      uploadedAt: sourceIso(source.date),
    },
    summary,
    counts,
    contacts: contactList,
    debts: normalizedDebts,
    payments: normalizedPayments,
    monthly,
    aging,
    topContacts: contactList.slice(0, 10),
    recent: {
      debts: normalizedDebts
        .slice()
        .sort((left, right) =>
          String(right.incurred).localeCompare(String(left.incurred)),
        )
        .slice(0, 12),
      payments: normalizedPayments.slice(0, 12),
    },
    dataQuality: {
      missingContacts,
      orphanPayments,
      lastBackupAt: sourceIso(source.date),
    },
  };
}
