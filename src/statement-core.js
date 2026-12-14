import { currencyOf, dateLabel, formatAmount, localDateKey } from "./format.js";

const csvCell = (value) => {
  const text = value == null ? "" : String(value);
  // Prevent spreadsheet formula execution from imported names or descriptions.
  const leading = text.replace(/^[\s\uFEFF\u0000-\u001F]+/, "");
  const numeric = /^-?\d+(?:\.\d+)?$/.test(leading);
  const safe =
    /^[=+@]/.test(leading) || (!numeric && leading.startsWith("-"))
      ? `'${text}`
      : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const row = (values) => values.map(csvCell).join(",");

const contactName = (contact) => contact?.n || "";

const debtTitle = (debt, lang) => {
  if (debt.desc) return debt.desc;
  return lang === "ar" ? "حساب بدون وصف" : "Account without description";
};

export function buildContactStatementCsv(
  state,
  contactId,
  { lang = "ar", currency = currencyOf(state), today = localDateKey() } = {},
) {
  const contact = (state?.contacts || []).find(
    (item) => Number(item.id) === Number(contactId),
  );
  if (!contact) throw new Error("الزبون غير موجود");

  const debts = (state?.debts || []).filter(
    (item) => Number(item.c) === Number(contactId),
  );
  const payments = state?.pays || [];
  const ar = lang === "ar";
  const lines = [];
  const title = ar ? "كشف حساب" : "Account statement";
  const labels = ar
    ? {
        customer: "الزبون",
        phone: "الهاتف",
        currency: "العملة",
        net: "الرصيد",
        to: "لي",
        by: "عليّ",
        date: "التاريخ",
        type: "النوع",
        description: "الوصف",
        amount: "المبلغ",
        balance: "الرصيد",
        debt: "دين",
        payment: "دفعة",
        writeOff: "إعدام الدين",
        none: "لا توجد حسابات",
      }
    : {
        customer: "Customer",
        phone: "Phone",
        currency: "Currency",
        net: "Balance",
        to: "Owed to me",
        by: "I owe",
        date: "Date",
        type: "Type",
        description: "Description",
        amount: "Amount",
        balance: "Balance",
        debt: "Debt",
        payment: "Payment",
        writeOff: "Debt written off",
        none: "No accounts",
      };

  let to = 0;
  let by = 0;
  const prepared = debts
    .slice()
    .sort(
      (left, right) =>
        String(left.di || "").localeCompare(String(right.di || "")) ||
        Number(left.id) - Number(right.id),
    )
    .map((debt) => {
      const debtPays = payments
        .filter((payment) => Number(payment.d) === Number(debt.id))
        .sort(
          (left, right) =>
            String(left.dt || left.at || "").localeCompare(
              String(right.dt || right.at || ""),
            ) || Number(left.id) - Number(right.id),
        );
      const initial = Number(debt.ao) || 0;
      const signedInitial = debt.debtor ? initial : -initial;
      let running = 0;
      const entries = [];
      if (initial || debt.di) {
        running += signedInitial;
        entries.push({
          date: debt.di,
          type: labels.debt,
          desc: debtTitle(debt, lang),
          amount: signedInitial,
          balance: running,
        });
      }
      for (const payment of debtPays) {
        const signedPayment = debt.debtor
          ? Number(payment.a) || 0
          : -(Number(payment.a) || 0);
        running += signedPayment;
        entries.push({
          date: payment.dt || String(payment.at || "").slice(0, 10),
          type: labels.payment,
          desc: payment.n || payment.r || "",
          amount: signedPayment,
          balance: running,
        });
      }
      const writeOffDate = String(debt.writeOff?.date || "").slice(0, 10);
      const writtenOff =
        !!debt.writeOff && (!writeOffDate || writeOffDate <= today);
      if (writtenOff && Math.abs(running) >= 0.005) {
        const adjustment = -running;
        running = 0;
        entries.push({
          date: writeOffDate || today,
          type: labels.writeOff,
          desc: debtTitle(debt, lang),
          amount: adjustment,
          balance: running,
        });
      }
      if (running >= 0) to += running;
      else by += -running;
      return { debt, entries, net: running };
    });

  lines.push(row([title]));
  lines.push(row([labels.customer, contactName(contact)]));
  if (contact.ph) lines.push(row([labels.phone, contact.ph]));
  lines.push(row([labels.currency, currency]));
  lines.push(
    row([
      labels.to,
      formatAmount(to, currency),
      labels.by,
      formatAmount(by, currency),
      labels.net,
      formatAmount(to - by, currency),
    ]),
  );
  lines.push("");
  lines.push(
    row([
      labels.date,
      labels.type,
      labels.description,
      labels.amount,
      labels.balance,
    ]),
  );

  if (!prepared.length) {
    lines.push(row(["", "", labels.none, "", ""]));
  } else {
    for (const account of prepared) {
      for (const entry of account.entries) {
        lines.push(
          row([
            dateLabel(entry.date),
            entry.type,
            entry.desc,
            formatAmount(entry.amount, currency),
            formatAmount(entry.balance, currency),
          ]),
        );
      }
    }
  }

  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
