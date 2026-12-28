import { normalizeAudit, normalizeTrash } from "./trash-core.js";
import { normalizeCurrencyCode } from "./currencies.js";

export const SCHEMA_VERSION = 9;

const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const text = (value) => (value == null ? "" : String(value));

const flag = (value) =>
  value === true ||
  value === 1 ||
  value === "1" ||
  (typeof value === "string" &&
    ["true", "yes", "y", "نعم", "مسدد"].includes(value.trim().toLowerCase()));

const isFalse = (value) =>
  value === false ||
  value === 0 ||
  value === "0" ||
  (typeof value === "string" &&
    ["false", "no", "n", "لا", "0"].includes(value.trim().toLowerCase()));

const validDate = (value) => {
  if (!value) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
};

export const empty = () => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { currency: "SDG" },
  contacts: [],
  debts: [],
  pays: [],
  trash: [],
  audit: [],
  nid: 1,
  ts: 0,
  dirty: false,
});

export const migrateLegacy = (input) => {
  if (!input || typeof input !== "object" || !Array.isArray(input.customers))
    return input;

  const state = empty();
  state.settings = {
    currency: "SDG",
    ...(input.settings && typeof input.settings === "object"
      ? input.settings
      : {}),
  };
  const customerIds = input.customers
    .map((customer) => Number(customer?.id))
    .filter((id) => Number.isFinite(id));
  state.nid = customerIds.reduce(
    (max, id) => Math.max(max, id + 1),
    Math.max(1, num(input.nid, 1)),
  );
  state.ts = num(input.ts);
  state.dirty = flag(input.dirty);

  const transactions = Array.isArray(input.tx) ? input.tx : [];
  const byCustomer = new Map();
  transactions.forEach((tx) => {
    const key = String(tx?.c);
    const list = byCustomer.get(key) || [];
    list.push(tx);
    byCustomer.set(key, list);
  });
  input.customers.forEach((customer) => {
    const source = customer && typeof customer === "object" ? customer : {};
    const customerId = Number.isFinite(Number(source.id))
      ? Number(source.id)
      : state.nid++;
    state.contacts.push({
      ...source,
      id: customerId,
      n: text(source.n),
      ph: text(source.ph || source.phone),
    });

    const own = byCustomer.get(String(source.id)) || [];
    if (!own.length) return;

    const total = own.reduce((sum, tx) => sum + num(tx?.a), 0);
    const debtor = total >= 0 ? 1 : 0;
    const debtId = state.nid++;
    state.debts.push({
      id: debtId,
      c: customerId,
      debtor,
      desc: "",
      ao: 0,
      di: text(own[0]?.d),
      due: "",
      settled: false,
    });
    own.forEach((tx) => {
      const amount = num(tx?.a) * (debtor ? 1 : -1);
      state.pays.push({
        id: state.nid++,
        d: debtId,
        a: amount,
        dt: text(tx?.d),
        at: text(tx?.at),
        r: text(tx?.r),
        n: text(tx?.n),
        ty: amount > 0 ? 3 : 0,
      });
    });
  });
  return state;
};

export const normalizeState = (input) => {
  const migrated = migrateLegacy(input);
  const base = migrated && typeof migrated === "object" ? migrated : {};
  const maxId = (list) =>
    (Array.isArray(list) ? list : []).reduce((max, entry) => {
      const id = Number(entry?.id);
      return Number.isFinite(id) ? Math.max(max, id) : max;
    }, 0);
  const trash = normalizeTrash(base.trash);
  const trashIds = trash.flatMap((entry) => [
    entry.data?.contact?.id,
    entry.data?.debt?.id,
    entry.data?.payment?.id,
    ...(Array.isArray(entry.data?.debts) ? entry.data.debts : []).map(
      (debt) => debt?.id,
    ),
    ...(Array.isArray(entry.data?.pays) ? entry.data.pays : []).map(
      (payment) => payment?.id,
    ),
  ]);
  let nextId = Math.max(
    1,
    num(base.nid, 1),
    maxId(base.contacts) + 1,
    maxId(base.debts) + 1,
    maxId(base.pays) + 1,
    ...trashIds.map((id) => (Number.isFinite(Number(id)) ? Number(id) + 1 : 1)),
  );

  const contacts = (Array.isArray(base.contacts) ? base.contacts : []).map(
    (entry) => {
      const source = entry && typeof entry === "object" ? entry : {};
      const rawId = Number(source.id);
      const id = Number.isFinite(rawId) ? rawId : nextId++;
      if (Number.isFinite(rawId)) nextId = Math.max(nextId, rawId + 1);
      return {
        ...source,
        id,
        n: text(source.n),
        ph: text(source.ph || source.phone),
        archived: flag(source.archived),
        archivedAt: text(source.archivedAt || source.archived_at),
        deletedAt: text(source.deletedAt || source.deleted_at),
        ...(source.u ? { u: source.u } : {}),
      };
    },
  );

  const debts = (Array.isArray(base.debts) ? base.debts : []).map((entry) => {
    const source = entry && typeof entry === "object" ? entry : {};
    const rawId = Number(source.id);
    const id = Number.isFinite(rawId) ? rawId : nextId++;
    if (Number.isFinite(rawId)) nextId = Math.max(nextId, rawId + 1);
    const rawWriteOff =
      source.writeOff &&
      typeof source.writeOff === "object" &&
      !Array.isArray(source.writeOff)
        ? source.writeOff
        : null;
    const writeOffDate = text(rawWriteOff?.date);
    const writeOff =
      rawWriteOff && validDate(writeOffDate)
        ? { date: writeOffDate, reason: text(rawWriteOff.reason) }
        : null;
    return {
      ...source,
      id,
      c: num(source.c),
      debtor: isFalse(source.debtor) ? 0 : 1,
      desc: text(source.desc),
      cat: text(source.cat || source.category),
      ao: num(source.ao),
      di: text(source.di),
      due: text(source.due),
      settled: flag(source.settled),
      closed: text(source.closed),
      writeOff: writeOff || undefined,
      ...(source.u ? { u: source.u } : {}),
    };
  });

  const pays = (Array.isArray(base.pays) ? base.pays : []).map((entry) => {
    const source = entry && typeof entry === "object" ? entry : {};
    const rawId = Number(source.id);
    const id = Number.isFinite(rawId) ? rawId : nextId++;
    if (Number.isFinite(rawId)) nextId = Math.max(nextId, rawId + 1);
    const type = Number(source.ty);
    return {
      ...source,
      id,
      d: num(source.d),
      a: num(source.a),
      dt: text(source.dt),
      at: text(source.at),
      r: text(source.r),
      n: text(source.n),
      pm: text(source.pm || source.paymentMethod || source.payment_method),
      ...(Number.isFinite(type) ? { ty: type } : {}),
    };
  });

  return {
    ...base,
    schemaVersion: Math.max(
      SCHEMA_VERSION,
      num(base.schemaVersion, SCHEMA_VERSION),
    ),
    settings: {
      currency: "SDG",
      ...(base.settings && typeof base.settings === "object"
        ? base.settings
        : {}),
    },
    contacts,
    debts,
    pays,
    trash,
    audit: normalizeAudit(base.audit),
    nid: Math.max(nextId, num(base.nid, 1)),
    ts: num(base.ts),
    dirty: flag(base.dirty),
  };
};

export const mapLegacyRows = ({ contacts, debts, payments }) => {
  const clean = (value) => (value == null ? "" : String(value).trim());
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
  const booleanValue = (value, fallback = false) => {
    if (value == null || value === "") return fallback;
    if (typeof value === "boolean") return value;
    const normalized = clean(value).toLowerCase();
    return ["1", "true", "yes", "y", "نعم", "مسدد", "paid", "settled"].includes(
      normalized,
    );
  };
  const isoDate = (value) => {
    const raw = clean(value);
    if (!raw || raw === "0") return "";
    if (/^\d{8}$/.test(raw)) {
      const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
      const date = new Date(formatted);
      return Number.isNaN(date.getTime())
        ? ""
        : date.toISOString().slice(0, 10);
    }
    const numeric = Number(raw);
    const date =
      Number.isFinite(numeric) && /^-?\d+(?:\.\d+)?$/.test(raw)
        ? new Date(Math.abs(numeric) < 1e12 ? numeric * 1000 : numeric)
        : new Date(raw);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
  };
  const isoDateTime = (value) => {
    const raw = clean(value);
    if (!raw || raw === "0") return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return "";
    if (/^\d{8}$/.test(raw)) return "";
    const numeric = Number(raw);
    const date =
      Number.isFinite(numeric) && /^-?\d+(?:\.\d+)?$/.test(raw)
        ? new Date(Math.abs(numeric) < 1e12 ? numeric * 1000 : numeric)
        : new Date(raw);
    if (Number.isNaN(date.getTime())) return "";
    const hasTime =
      date.getHours() ||
      date.getMinutes() ||
      date.getSeconds() ||
      date.getMilliseconds();
    return hasTime ? date.toISOString() : "";
  };
  const system = /system generated|من قبل النظام/i;
  const nameKey = (value) => clean(value).toLowerCase();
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
  };
  const readDate = (value) => {
    const raw = clean(value);
    if (!raw || raw === "0") return "";
    const parsed = isoDate(raw);
    if (!parsed) warnings.invalidDates += 1;
    return parsed;
  };
  const contactByKey = new Map();
  const contactByName = new Map();
  const outContacts = [];
  const outDebts = [];
  const outPays = [];
  const debtMap = new Map();
  const debtMeta = new Map();
  let nid = 1;
  let fallbackContactId = null;

  const addContact = (row, source = "contacts") => {
    const c = row && typeof row === "object" ? row : {};
    const uuid = clean(
      c.contact_uuid ?? c.customer_uuid ?? c.client_uuid ?? c.u ?? c.uuid,
    );
    const rowId =
      c._id != null ? clean(c._id) : c.id != null ? clean(c.id) : "";
    const name =
      clean(
        c.name ?? c.n ?? c.full_name ?? c.customer_name ?? c.contact_name,
      ) || "بدون اسم";
    const phone = clean(c.phone ?? c.ph ?? c.mobile ?? c.phone_number);
    const key = uuid || rowId || (source === "debt" ? nameKey(name) : "");
    if (!key) {
      warnings.skippedContacts += 1;
      return null;
    }
    if (contactByKey.has(key)) {
      warnings.duplicateContacts += 1;
      return contactByKey.get(key);
    }
    const id = nid++;
    contactByKey.set(key, id);
    if (rowId) contactByKey.set(rowId, id);
    if (uuid && uuid !== rowId) contactByKey.set(uuid, id);
    if (!contactByName.has(nameKey(name))) contactByName.set(nameKey(name), id);
    contactByKey.set(nameKey(name), id);
    outContacts.push({
      id,
      n: name,
      ph: phone,
      archived: booleanValue(c.archived ?? c.is_archived, false),
      archivedAt: clean(c.archived_at ?? c.archivedAt),
      deletedAt: clean(c.deleted_at ?? c.deletedAt),
      ...(uuid ? { u: uuid } : {}),
    });
    if (source === "debt") warnings.createdContacts += 1;
    return id;
  };

  (Array.isArray(contacts) ? contacts : []).forEach((row) => addContact(row));

  const resolveContact = (d) => {
    const keys = [
      d.contact_uuid,
      d.contact_uuid_fk,
      d.customer_uuid,
      d.customer_id,
      d.client_uuid,
      d.client_id,
      d.contact_id,
      d.contact,
      d.c,
    ]
      .map(clean)
      .filter(Boolean);
    for (const key of keys) {
      if (contactByKey.has(key)) return contactByKey.get(key);
    }
    const name = clean(
      d.name ?? d.contact_name ?? d.customer_name ?? d.full_name,
    );
    if (name && contactByName.has(nameKey(name)))
      return contactByName.get(nameKey(name));
    if (name) return addContact({ name }, "debt");
    if (!fallbackContactId) {
      fallbackContactId = nid++;
      outContacts.push({ id: fallbackContactId, n: "بدون اسم", ph: "" });
      contactByName.set(nameKey("بدون اسم"), fallbackContactId);
      warnings.createdContacts += 1;
    }
    return fallbackContactId;
  };

  (Array.isArray(debts) ? debts : []).forEach((row) => {
    const d = row && typeof row === "object" ? row : {};
    const uuid = clean(d.uuid ?? d.debt_uuid ?? d.account_uuid ?? d.loan_uuid);
    const rowId =
      d._id != null
        ? clean(d._id)
        : d.id != null
          ? clean(d.id)
          : d.debt_id != null
            ? clean(d.debt_id)
            : d.account_id != null
              ? clean(d.account_id)
              : "";
    const key = uuid || rowId;
    if (!key) {
      warnings.skippedDebts += 1;
      return;
    }
    if (debtMap.has(key)) {
      warnings.duplicateDebts += 1;
      return;
    }
    const contactId = resolveContact(d);
    const id = nid++;
    debtMap.set(key, id);
    if (rowId) debtMap.set(rowId, id);
    const rawAmount = d.amount_owed ?? d.amount ?? d.ao ?? d.value;
    const rawBalance = d.balance ?? d.bal ?? d.remaining;
    const amount =
      rawAmount != null ? numberValue(rawAmount) : numberValue(rawBalance);
    const amountPaid = numberValue(d.amount_paid ?? d.paid ?? d.paid_amount);
    const balanceValue =
      rawBalance != null ? numberValue(rawBalance, Number.NaN) : Number.NaN;
    const writeOffDate = readDate(
      d.write_off_date ?? d.write_off?.date ?? d.writeOff?.date,
    );
    const writeOffReason = clean(
      d.write_off_reason ?? d.write_off?.reason ?? d.writeOff?.reason,
    );
    const currency = normalizeCurrencyCode(
      d.currency ?? d.cur ?? d.currency_code,
      "",
    );
    outDebts.push({
      id,
      u: uuid || undefined,
      c: contactId,
      desc: clean(d.description ?? d.desc ?? d.note ?? d.memo),
      cat: clean(d.category ?? d.cat ?? d.debt_category),
      debtor: booleanValue(d.debtor ?? d.is_debtor, true) ? 1 : 0,
      ao: amount,
      di: readDate(d.date_incurred ?? d.di ?? d.date ?? d.created_at),
      due: readDate(d.date_due ?? d.due ?? d.due_date),
      settled: booleanValue(d.settled, false),
      closed: readDate(d.date_closed ?? d.closed ?? d.closed_at),
      ...(writeOffDate || writeOffReason
        ? { writeOff: { date: writeOffDate, reason: writeOffReason } }
        : {}),
      ...(currency ? { currency } : {}),
    });
    debtMeta.set(id, {
      writtenOff: Boolean(writeOffDate || writeOffReason),
      currency,
      amountPaid,
      balanceValue,
      amount,
      closed: clean(d.date_closed ?? d.closed),
    });
  });

  const paymentCount = new Map();
  (Array.isArray(payments) ? payments : []).forEach((row) => {
    const p = row && typeof row === "object" ? row : {};
    const debtKey =
      [
        p.debt_id_fk,
        p.debt_uuid,
        p.debt_id,
        p.debt,
        p.d,
        p.account_id,
        p.account_uuid,
        p.loan_id,
        p.loan_uuid,
      ]
        .map(clean)
        .find(Boolean) || "";
    const debtId = debtMap.get(debtKey);
    if (!debtId) {
      warnings.orphanPayments += 1;
      return;
    }
    const amount = numberValue(p.amount ?? p.a ?? p.value);
    if (!Number.isFinite(amount) || amount === 0) {
      warnings.skippedPayments += 1;
      return;
    }
    const description = clean(p.description ?? p.n ?? p.note ?? p.memo);
    const type = Number(p.type ?? p.ty);
    const paymentDate =
      p.payment_date ?? p.dt ?? p.date ?? p.created_at ?? p.timestamp;
    outPays.push({
      id: nid++,
      d: debtId,
      a: amount,
      dt: readDate(paymentDate),
      at: isoDateTime(paymentDate),
      r: clean(p.reference ?? p.r ?? p.ref),
      n: system.test(description) ? "" : description,
      pm: clean(p.method ?? p.payment_method ?? p.pm),
      ...(Number.isFinite(type) ? { ty: type } : {}),
    });
    paymentCount.set(debtId, (paymentCount.get(debtId) || 0) + 1);
  });

  debtMeta.forEach((meta, debtId) => {
    if (paymentCount.get(debtId)) return;
    // A written-off debt is exported with balance 0 while amount_owed keeps
    // the original value; turning that difference into a payment invented a
    // settlement that never happened.
    if (meta.writtenOff) return;
    const adjustment =
      Math.abs(meta.amountPaid) > 0.005
        ? -Math.abs(meta.amountPaid)
        : Number.isFinite(meta.balanceValue) &&
            Math.abs(meta.amount - meta.balanceValue) > 0.005
          ? meta.balanceValue - meta.amount
          : 0;
    if (!adjustment) return;
    outPays.push({
      id: nid++,
      d: debtId,
      a: adjustment,
      dt: meta.closed ? isoDate(meta.closed) : "",
      at: meta.closed ? isoDateTime(meta.closed) : "",
      r: "",
      n: "سداد الدين",
      ty: 1,
    });
    warnings.syntheticPayments += 1;
  });

  const currencyCounts = new Map();
  outDebts.forEach((debt) => {
    if (!debt.currency) return;
    currencyCounts.set(
      debt.currency,
      (currencyCounts.get(debt.currency) || 0) + 1,
    );
  });
  const ledgerCurrency = [...currencyCounts.entries()].sort(
    (left, right) => right[1] - left[1],
  )[0]?.[0];

  return {
    state: normalizeState({
      contacts: outContacts,
      debts: outDebts,
      pays: outPays,
      nid,
      ts: Date.now(),
      dirty: true,
      ...(ledgerCurrency ? { settings: { currency: ledgerCurrency } } : {}),
    }),
    warnings,
  };
};

export const inspectState = (input) => {
  const state = normalizeState(input);
  const issues = [];
  const contactById = new Map(
    state.contacts.map((contact) => [String(contact.id), contact]),
  );
  const debtById = new Map(state.debts.map((debt) => [String(debt.id), debt]));
  const debtOperation = (debt) => ({
    kind: "debt",
    id: debt.id,
    customer: contactById.get(String(debt.c))?.n || "",
    description: debt.desc || "",
    amount: debt.ao,
    date: debt.di || debt.due || debt.closed || "",
  });
  const paymentOperation = (payment) => {
    const debt = debtById.get(String(payment.d));
    return {
      kind: "payment",
      id: payment.id,
      customer: debt ? contactById.get(String(debt.c))?.n || "" : "",
      description: payment.n || payment.r || "",
      amount: payment.a,
      date: payment.dt || "",
      debtId: payment.d,
      debtDescription: debt?.desc || "",
    };
  };

  const duplicateItems = (records, build) => {
    const occurrences = new Map();
    records.forEach((record) => {
      const key = String(record.id);
      const list = occurrences.get(key) || [];
      list.push(build(record));
      occurrences.set(key, list);
    });
    return [...occurrences.values()]
      .filter((list) => list.length > 1)
      .flatMap((list) =>
        list.map((item) => ({ ...item, reason: "duplicateId" })),
      );
  };
  const duplicateIds =
    state.contacts.length -
    new Set(state.contacts.map((contact) => contact.id)).size +
    (state.debts.length - new Set(state.debts.map((debt) => debt.id)).size) +
    (state.pays.length - new Set(state.pays.map((payment) => payment.id)).size);
  if (duplicateIds > 0) {
    const items = [
      ...duplicateItems(state.contacts, (contact) => ({
        kind: "contact",
        id: contact.id,
        customer: contact.n,
        description: contact.n,
        amount: null,
        date: "",
      })),
      ...duplicateItems(state.debts, debtOperation),
      ...duplicateItems(state.pays, paymentOperation),
    ];
    issues.push({ type: "duplicateIds", count: duplicateIds, items });
  }

  const orphanPayments = state.pays
    .filter((payment) => !debtById.has(String(payment.d)))
    .map((payment) => ({
      ...paymentOperation(payment),
      reason: "orphanPayment",
      missingDebtId: payment.d,
    }));
  if (orphanPayments.length > 0)
    issues.push({
      type: "orphanPayments",
      count: orphanPayments.length,
      items: orphanPayments,
    });

  const missingContacts = state.debts
    .filter((debt) => !contactById.has(String(debt.c)))
    .map((debt) => ({
      ...debtOperation(debt),
      reason: "missingContact",
      missingContactId: debt.c,
    }));
  if (missingContacts.length > 0)
    issues.push({
      type: "missingContacts",
      count: missingContacts.length,
      items: missingContacts,
    });

  const balances = {};
  state.pays.forEach((payment) => {
    const key = String(payment.d);
    balances[key] = (balances[key] || 0) + payment.a;
  });
  const settledWithBalance = state.debts
    .filter(
      (debt) =>
        debt.settled &&
        !debt.writeOff &&
        Math.abs(debt.ao + (balances[String(debt.id)] || 0)) >= 0.005,
    )
    .map((debt) => ({
      ...debtOperation(debt),
      reason: "settledWithBalance",
      balance: debt.ao + (balances[String(debt.id)] || 0),
    }));
  if (settledWithBalance.length > 0)
    issues.push({
      type: "settledWithBalance",
      count: settledWithBalance.length,
      items: settledWithBalance,
    });

  const invalidDates = [];
  const addInvalidDate = (
    record,
    kind,
    field,
    value,
    customer,
    description,
  ) => {
    if (validDate(value)) return;
    invalidDates.push({
      kind,
      id: record.id,
      customer,
      description,
      date: value,
      field,
      value,
      reason: "invalidDate",
    });
  };
  state.debts.forEach((debt) => {
    const customer = contactById.get(String(debt.c))?.n || "";
    addInvalidDate(debt, "debt", "di", debt.di, customer, debt.desc || "");
    addInvalidDate(debt, "debt", "due", debt.due, customer, debt.desc || "");
    addInvalidDate(
      debt,
      "debt",
      "closed",
      debt.closed,
      customer,
      debt.desc || "",
    );
  });
  state.pays.forEach((payment) => {
    const operation = paymentOperation(payment);
    addInvalidDate(
      payment,
      "payment",
      "dt",
      payment.dt,
      operation.customer,
      operation.description,
    );
  });
  if (invalidDates.length > 0)
    issues.push({
      type: "invalidDates",
      count: invalidDates.length,
      items: invalidDates,
    });

  return issues;
};

const FATAL_INTEGRITY_TYPES = new Set([
  "duplicateIds",
  "orphanPayments",
  "missingContacts",
]);

export const fatalIntegrityIssues = (input) =>
  inspectState(input).filter((issue) => FATAL_INTEGRITY_TYPES.has(issue.type));

export const assertStateIntegrity = (input) => {
  const issues = fatalIntegrityIssues(input);
  if (!issues.length) return input;
  if (issues.some((issue) => issue.type === "duplicateIds"))
    throw new Error(
      "النسخة تحتوي معرفات مكررة، ولم يتم استخدامها لحماية البيانات.",
    );
  throw new Error(
    "النسخة تحتوي مراجع مفقودة بين الزبائن والديون والدفعات، ولم يتم استخدامها لحماية البيانات.",
  );
};
