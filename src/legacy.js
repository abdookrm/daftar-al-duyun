import { mapLegacyRows } from "./state.js";

const CONTACT_TABLES = [
  "contacts",
  "contact",
  "customers",
  "customer",
  "clients",
  "client",
  "people",
  "person",
  "persons",
  "users",
  "user",
];
const DEBT_TABLES = [
  "debts",
  "debt",
  "accounts",
  "account",
  "loans",
  "loan",
  "invoices",
  "invoice",
];
const PAYMENT_TABLES = [
  "payments",
  "payment",
  "transactions",
  "transaction",
  "tx",
  "entries",
  "entry",
  "ledger",
];
const CUSTOMER_TABLES = [
  "customers",
  "customer",
  "clients",
  "client",
  "contacts",
  "contact",
  "people",
  "person",
  "users",
  "user",
];
const TRANSACTION_TABLES = [
  "transactions",
  "transaction",
  "tx",
  "entries",
  "entry",
  "ledger",
  "payments",
  "payment",
];

const clean = (value) => (value == null ? "" : String(value).trim());
const lower = (value) => clean(value).toLowerCase();
const numberValue = (value, fallback = 0) => {
  if (value == null || value === "") return fallback;
  if (typeof value === "number")
    return Number.isFinite(value) ? value : fallback;
  const raw = clean(value);
  if (!raw) return fallback;
  const negative = /^\(.*\)$/.test(raw);
  const parsed = Number.parseFloat(
    raw.replace(/[^\d.,-]/g, "").replace(/,/g, ""),
  );
  if (!Number.isFinite(parsed)) return fallback;
  return negative ? -Math.abs(parsed) : parsed;
};
const hasColumn = (columns, table, names) => {
  const list = (columns?.[table] || []).map(lower);
  return names.some((name) => list.includes(name));
};

const pickTable = (tables, names) => {
  const set = new Set(tables);
  return names.find((name) => set.has(name)) || null;
};

const transactionCustomerKey = (row) =>
  clean(
    row.customer_id ??
      row.contact_id ??
      row.client_id ??
      row.customer_uuid ??
      row.contact_uuid ??
      row.client_uuid ??
      row.c ??
      row.contact,
  );
const transactionAccountKey = (row) =>
  clean(
    row.debt_id ??
      row.account_id ??
      row.loan_id ??
      row.debt_uuid ??
      row.account_uuid ??
      row.loan_uuid,
  );
const transactionName = (row) =>
  clean(
    row.customer_name ??
      row.contact_name ??
      row.client_name ??
      row.name ??
      row.full_name,
  );
const transactionDate = (row) =>
  row.date ?? row.d ?? row.created_at ?? row.timestamp ?? row.payment_date ?? row.dt;
const transactionDescription = (row) =>
  clean(row.description ?? row.desc ?? row.note ?? row.memo ?? row.n);
const transactionReference = (row) =>
  clean(row.reference ?? row.ref ?? row.r);

const mapCustomersTransactions = ({ customers, transactions }) => {
  const warnings = {
    skippedContacts: 0,
    duplicateContacts: 0,
    createdContacts: 0,
    orphanDebts: 0,
    duplicateDebts: 0,
    skippedDebts: 0,
    orphanPayments: 0,
    skippedPayments: 0,
    syntheticPayments: 0,
    invalidDates: 0,
    missingContactsTable: 0,
    missingPaymentsTable: 0,
    legacyCustomerTransactions: 0,
    syntheticDebts: 0,
    skippedTransactions: 0,
  };
  const contactRows = [];
  const contactAliases = new Map();
  const addContact = (key, name, phone = "", aliases = []) => {
    const safeKey = clean(key) || `legacy-contact-${contactRows.length + 1}`;
    if (contactAliases.has(safeKey)) return contactAliases.get(safeKey);
    contactAliases.set(safeKey, safeKey);
    for (const alias of aliases) {
      const cleanAlias = clean(alias);
      if (cleanAlias && !contactAliases.has(cleanAlias))
        contactAliases.set(cleanAlias, safeKey);
    }
    contactRows.push({
      _id: safeKey,
      contact_uuid: safeKey,
      name: clean(name) || "بدون اسم",
      phone: clean(phone),
    });
    return safeKey;
  };
  const resolveContactKey = (key) => contactAliases.get(clean(key)) || clean(key);

  (Array.isArray(customers) ? customers : []).forEach((row, index) => {
    const customer = row && typeof row === "object" ? row : {};
    const aliases = [
      customer._id,
      customer.id,
      customer.customer_id,
      customer.contact_id,
      customer.uuid,
      customer.contact_uuid,
      customer.customer_uuid,
      customer.u,
    ]
      .map(clean)
      .filter(Boolean);
    const key = aliases[0] || `legacy-customer-${index + 1}`;
    addContact(
      key,
      customer.name ??
        customer.n ??
        customer.full_name ??
        customer.customer_name,
      customer.phone ?? customer.ph ?? customer.mobile,
      aliases,
    );
  });

  const groups = new Map();
  const txRows = Array.isArray(transactions) ? transactions : [];
  txRows.forEach((row) => {
    const tx = row && typeof row === "object" ? row : {};
    const rawCustomerKey = transactionCustomerKey(tx);
    let customerKey = resolveContactKey(rawCustomerKey);
    if (!customerKey && transactionName(tx))
      customerKey = `name:${lower(transactionName(tx))}`;
    if (!customerKey) customerKey = "name:بدون اسم";
    if (!contactAliases.has(customerKey)) {
      addContact(customerKey, transactionName(tx), "", [rawCustomerKey]);
      warnings.createdContacts += 1;
    }
    const rawAmount = tx.amount ?? tx.a ?? tx.value ?? tx.total;
    let amount = numberValue(rawAmount);
    if (!amount && (tx.debit != null || tx.credit != null))
      amount = numberValue(tx.credit) - numberValue(tx.debit);
    if (!amount) {
      warnings.skippedTransactions += 1;
      return;
    }
    const accountKey = transactionAccountKey(tx);
    const groupKey = `${customerKey}|${accountKey || "default"}`;
    const group = groups.get(groupKey) || {
      customerKey,
      accountKey,
      description: "",
      firstDate: "",
      total: 0,
      rows: [],
    };
    if (!group.description && transactionDescription(tx))
      group.description = transactionDescription(tx);
    if (!group.firstDate) group.firstDate = transactionDate(tx) ?? "";
    group.total += amount;
    group.rows.push({
      amount,
      date: transactionDate(tx) ?? "",
      description: transactionDescription(tx),
      reference: transactionReference(tx),
    });
    groups.set(groupKey, group);
  });

  const debtRows = [];
  const paymentRows = [];
  let debtNumber = 1;
  let paymentNumber = 1;
  for (const group of groups.values()) {
    const debtor = group.total >= 0 ? 1 : 0;
    const debtKey = `legacy-debt-${debtNumber}`;
    const debtId = debtNumber++;
    debtRows.push({
      _id: debtId,
      uuid: debtKey,
      contact_uuid: group.customerKey,
      description: group.description,
      amount_owed: 0,
      date_incurred: group.firstDate,
      debtor: debtor ? "1" : "0",
      settled: "0",
    });
    for (const tx of group.rows) {
      paymentRows.push({
        payment_id: `legacy-payment-${paymentNumber++}`,
        debt_id_fk: debtKey,
        payment_date: tx.date,
        amount: String(tx.amount * (debtor ? 1 : -1)),
        description: tx.description,
        reference: tx.reference,
      });
    }
  }

  const mapped = mapLegacyRows({
    contacts: contactRows,
    debts: debtRows,
    payments: paymentRows,
  });
  return {
    ...mapped,
    adapter: "customers-transactions",
    warnings: {
      ...mapped.warnings,
      createdContacts:
        mapped.warnings.createdContacts + warnings.createdContacts,
      legacyCustomerTransactions: txRows.length,
      syntheticDebts: debtRows.length,
      skippedTransactions: warnings.skippedTransactions,
    },
  };
};

export const mapLegacyTables = ({ tables = [], rows = {}, columns = {} } = {}) => {
  const tableList = tables.map(lower);
  const rowFor = (name) => (name ? rows[name] || rows[lower(name)] || [] : []);
  const contactTable = pickTable(tableList, CONTACT_TABLES);
  const debtTable = pickTable(tableList, DEBT_TABLES);
  const firstTableWithColumns = (names, required) =>
    tableList.find(
      (table) =>
        names.includes(table) && hasColumn(columns, table, required),
    ) || null;
  const paymentTable =
    pickTable(tableList, ["payments", "payment"]) ||
    firstTableWithColumns(PAYMENT_TABLES, [
      "debt_id_fk",
      "debt_uuid",
      "debt_id",
      "account_id",
      "account_uuid",
      "loan_id",
      "loan_uuid",
    ]);
  const customerTable = pickTable(tableList, CUSTOMER_TABLES);
  const transactionTable = pickTable(tableList, TRANSACTION_TABLES);

  if (debtTable) {
    const mapped = mapLegacyRows({
      contacts: rowFor(contactTable),
      debts: rowFor(debtTable),
      payments: rowFor(paymentTable),
    });
    return {
      ...mapped,
      adapter:
        contactTable === "contacts" &&
        debtTable === "debts" &&
        paymentTable === "payments"
          ? "v8"
          : "v8-aliases",
      warnings: {
        ...mapped.warnings,
        missingContactsTable: contactTable ? 0 : 1,
        missingPaymentsTable: paymentTable ? 0 : 1,
      },
    };
  }

  if (customerTable && transactionTable) {
    return mapCustomersTransactions({
      customers: rowFor(customerTable),
      transactions: rowFor(transactionTable),
    });
  }

  if (contactTable) {
    const mapped = mapLegacyRows({
      contacts: rowFor(contactTable),
      debts: [],
      payments: [],
    });
    return {
      ...mapped,
      adapter: "contacts-only",
      warnings: {
        ...mapped.warnings,
        missingPaymentsTable: 1,
      },
    };
  }

  return null;
};

export const legacyTableNames = {
  contacts: CONTACT_TABLES,
  debts: DEBT_TABLES,
  payments: PAYMENT_TABLES,
  customers: CUSTOMER_TABLES,
  transactions: TRANSACTION_TABLES,
};
