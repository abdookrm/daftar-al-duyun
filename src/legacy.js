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
const ACCOUNT_LEDGER_TABLES = ["acountclient", "acount_details"];
const ACCOUNT_LEDGER_TYPES = ["typeacount"];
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

const accountLedgerDeleted = (row) => {
  const value = clean(row?.deleted_at);
  return Boolean(value && !/^0+(?:[-/ :.T]0+)*$/.test(value));
};

const mapAccountLedger = ({ accounts, details, types = [], currencies = [] }) => {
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
    accountLedgerAccounts: 0,
    accountLedgerEntries: 0,
    accountLedgerSkippedEntries: 0,
    accountLedgerSkippedAccounts: 0,
    accountLedgerInactiveAccounts: 0,
    accountLedgerUnknownCurrency: 0,
  };
  const typeById = new Map(
    (Array.isArray(types) ? types : []).map((row) => [
      clean(row?.id),
      clean(row?.category_name ?? row?.name),
    ]),
  );
  const currencyCode = clean(
    (Array.isArray(currencies) ? currencies : [])
      .map((row) => row?.code)
      .find((value) => /^[A-Za-z]{3}$/.test(clean(value))),
  ).toUpperCase();
  if (!currencyCode) warnings.accountLedgerUnknownCurrency = 1;

  const contactRows = [];
  const debtRows = [];
  const paymentRows = [];
  let paymentNumber = 1;
  (Array.isArray(accounts) ? accounts : []).forEach((row) => {
    const account = row && typeof row === "object" ? row : {};
    if (accountLedgerDeleted(account)) {
      warnings.accountLedgerSkippedAccounts += 1;
      return;
    }
    const accountId = clean(account.id ?? account._id ?? account.idClient);
    if (!accountId) {
      warnings.accountLedgerSkippedAccounts += 1;
      return;
    }
    const accountDetails = (Array.isArray(details) ? details : [])
      .filter(
        (entry) =>
          clean(entry?.idAcount ?? entry?.idAccount ?? entry?.account_id) ===
            accountId && !accountLedgerDeleted(entry),
      )
      .sort(
        (left, right) =>
          Number(left?.id || 0) - Number(right?.id || 0) ||
          clean(left?.date).localeCompare(clean(right?.date)),
      );
    if (!accountDetails.length) {
      warnings.accountLedgerSkippedAccounts += 1;
      return;
    }
    const contactKey = `account-ledger-contact-${accountId}`;
    const debtKey = `account-ledger-debt-${accountId}`;
    const category = typeById.get(clean(account.idTypeAcount)) || "";
    const first = accountDetails[0] || {};
    const sum = accountDetails.reduce(
      (total, entry) => total + numberValue(entry?.balence ?? entry?.balance),
      0,
    );
    const debtor = sum >= 0;
    contactRows.push({
      _id: contactKey,
      contact_uuid: contactKey,
      name: clean(account.acount_name ?? account.name) || "بدون اسم",
      phone: clean(account.phone ?? account.phone_number),
    });
    if (clean(account.status) === "0") warnings.accountLedgerInactiveAccounts += 1;
    debtRows.push({
      _id: debtKey,
      uuid: debtKey,
      contact_uuid: contactKey,
      description: category || "حساب",
      category,
      amount_owed: 0,
      date_incurred: first.date ?? first.created_at ?? "",
      debtor: debtor ? "1" : "0",
      settled: Math.abs(sum) < 0.005 ? "1" : "0",
    });
    for (const entry of accountDetails) {
      const amount = numberValue(entry?.balence ?? entry?.balance);
      if (Math.abs(amount) < 0.005) {
        warnings.accountLedgerSkippedEntries += 1;
        continue;
      }
      paymentRows.push({
        payment_id: `account-ledger-payment-${accountId}-${paymentNumber++}`,
        debt_id_fk: debtKey,
        payment_date: entry?.date ?? entry?.created_at ?? "",
        amount: String(amount),
        description: clean(entry?.details ?? entry?.description),
        type: amount > 0 ? "3" : "0",
      });
    }
    warnings.accountLedgerAccounts += 1;
    warnings.accountLedgerEntries += accountDetails.length;
  });

  const mapped = mapLegacyRows({
    contacts: contactRows,
    debts: debtRows,
    payments: paymentRows,
  });
  if (currencyCode) mapped.state.settings.currency = currencyCode;
  return {
    ...mapped,
    adapter: "account-ledger-v7",
    warnings: { ...mapped.warnings, ...warnings },
  };
};

export const mapLegacyTables = ({ tables = [], rows = {}, columns = {} } = {}) => {
  const tableList = tables.map(lower);
  const rowFor = (name) => (name ? rows[name] || rows[lower(name)] || [] : []);
  const accountTable = pickTable(tableList, ACCOUNT_LEDGER_TABLES);
  const accountDetailsTable = tableList.find((table) => table === "acount_details");
  if (accountTable && accountDetailsTable) {
    return mapAccountLedger({
      accounts: rowFor(accountTable),
      details: rowFor(accountDetailsTable),
      types: rowFor(pickTable(tableList, ACCOUNT_LEDGER_TYPES)),
      currencies: rowFor(pickTable(tableList, ["curency", "currency"])),
    });
  }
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
  accountLedger: [...ACCOUNT_LEDGER_TABLES, ...ACCOUNT_LEDGER_TYPES, "curency", "currency"],
};
