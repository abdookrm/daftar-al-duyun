export const SCHEMA_VERSION = 1;

const num = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const text = (value) => (value == null ? "" : String(value));

const flag = (value) => value === true || value === 1 || value === "1";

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
  settings: {},
  contacts: [],
  debts: [],
  pays: [],
  nid: 1,
  ts: 0,
  dirty: false,
});

export const migrateLegacy = (input) => {
  if (!input || typeof input !== "object" || !Array.isArray(input.customers))
    return input;

  const state = empty();
  state.settings =
    input.settings && typeof input.settings === "object"
      ? { ...input.settings }
      : {};
  const customerIds = input.customers
    .map((customer) => Number(customer?.id))
    .filter((id) => Number.isFinite(id));
  state.nid = Math.max(1, num(input.nid, 1), ...customerIds.map((id) => id + 1));
  state.ts = num(input.ts);
  state.dirty = flag(input.dirty);

  const transactions = Array.isArray(input.tx) ? input.tx : [];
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

    const own = transactions.filter(
      (tx) => String(tx?.c) === String(source.id),
    );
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
  let nextId = Math.max(
    1,
    num(base.nid, 1),
    maxId(base.contacts) + 1,
    maxId(base.debts) + 1,
    maxId(base.pays) + 1,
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
        ...(source.u ? { u: source.u } : {}),
      };
    },
  );

  const debts = (Array.isArray(base.debts) ? base.debts : []).map((entry) => {
    const source = entry && typeof entry === "object" ? entry : {};
    const rawId = Number(source.id);
    const id = Number.isFinite(rawId) ? rawId : nextId++;
    if (Number.isFinite(rawId)) nextId = Math.max(nextId, rawId + 1);
    return {
      ...source,
      id,
      c: num(source.c),
      debtor: source.debtor === 0 || source.debtor === "0" ? 0 : 1,
      desc: text(source.desc),
      ao: num(source.ao),
      di: text(source.di),
      due: text(source.due),
      settled: flag(source.settled),
      closed: text(source.closed),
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
      r: text(source.r),
      n: text(source.n),
      ...(Number.isFinite(type) ? { ty: type } : {}),
    };
  });

  return {
    ...base,
    schemaVersion: Math.max(SCHEMA_VERSION, num(base.schemaVersion, SCHEMA_VERSION)),
    settings:
      base.settings && typeof base.settings === "object"
        ? { ...base.settings }
        : {},
    contacts,
    debts,
    pays,
    nid: Math.max(nextId, num(base.nid, 1)),
    ts: num(base.ts),
    dirty: flag(base.dirty),
  };
};

export const mapLegacyRows = ({ contacts, debts, payments }) => {
  const isoDate = (value) => {
    if (!value || String(value) === "0") return "";
    const date =
      typeof value === "number" || /^\d+$/.test(String(value))
        ? new Date(Number(value))
        : new Date(String(value));
    return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
  };
  const system = /system generated|من قبل النظام/i;
  const map = {};
  const debtMap = {};
  const outContacts = [];
  const outDebts = [];
  const outPays = [];
  const warnings = {
    skippedContacts: 0,
    duplicateContacts: 0,
    orphanDebts: 0,
    duplicateDebts: 0,
    skippedDebts: 0,
    orphanPayments: 0,
    skippedPayments: 0,
    invalidDates: 0,
  };
  const readDate = (value) => {
    if (!value) return "";
    const parsed = isoDate(value);
    if (!parsed) warnings.invalidDates += 1;
    return parsed;
  };
  let nid = 1;

  (Array.isArray(contacts) ? contacts : []).forEach((row) => {
    const c = row && typeof row === "object" ? row : {};
    const key = c.contact_uuid || c.u || (c._id != null ? String(c._id) : "");
    if (!key) {
      warnings.skippedContacts += 1;
      return;
    }
    if (map[key]) {
      warnings.duplicateContacts += 1;
      return;
    }
    const id = nid++;
    map[key] = id;
    if (c._id != null) map[String(c._id)] = id;
    outContacts.push({
      id,
      n: c.name || c.n || "بدون اسم",
      ph: String(c.phone || c.ph || ""),
      u: c.contact_uuid || c.u || undefined,
    });
  });

  (Array.isArray(debts) ? debts : []).forEach((row) => {
    const d = row && typeof row === "object" ? row : {};
    const contactKey =
      d.contact_uuid ||
      d.contact ||
      (d.contact_uuid_fk != null ? String(d.contact_uuid_fk) : "");
    const contactId = map[contactKey] || map[String(contactKey)];
    if (!contactId) {
      warnings.orphanDebts += 1;
      return;
    }
    const key = d.uuid || (d._id != null ? String(d._id) : "");
    if (!key) {
      warnings.skippedDebts += 1;
      return;
    }
    if (debtMap[key]) {
      warnings.duplicateDebts += 1;
      return;
    }
    const id = nid++;
    debtMap[key] = id;
    if (d._id != null) debtMap[String(d._id)] = id;
    const amount = parseFloat(d.amount_owed ?? d.amount ?? d.balance ?? 0);
    outDebts.push({
      id,
      u: d.uuid || undefined,
      c: contactId,
      desc: d.description || d.desc || "",
      debtor: String(d.debtor ?? "1") === "1" ? 1 : 0,
      ao: Number.isFinite(amount) ? amount : 0,
      di: readDate(d.date_incurred || d.di),
      due: readDate(d.date_due || d.due),
      settled: String(d.settled ?? "0") === "1",
      closed: readDate(d.date_closed || d.closed),
    });
  });

  (Array.isArray(payments) ? payments : []).forEach((row) => {
    const p = row && typeof row === "object" ? row : {};
    const debtKey = p.debt_id_fk || p.debt_id || p.d;
    const debtId = debtMap[debtKey] || debtMap[String(debtKey)];
    if (!debtId) {
      warnings.orphanPayments += 1;
      return;
    }
    const amount = parseFloat(p.amount ?? p.a);
    if (!Number.isFinite(amount) || amount === 0) {
      warnings.skippedPayments += 1;
      return;
    }
    const description = p.description || p.n || "";
    outPays.push({
      id: nid++,
      d: debtId,
      a: amount,
      dt: readDate(p.payment_date || p.dt),
      r: "",
      n: system.test(description) ? "" : description,
      ty: p.type ?? p.ty,
    });
  });

  return {
    state: normalizeState({
      contacts: outContacts,
      debts: outDebts,
      pays: outPays,
      nid,
      ts: Date.now(),
      dirty: true,
    }),
    warnings,
  };
};

export const inspectState = (input) => {
  const state = normalizeState(input);
  const issues = [];
  const contactIds = new Set(state.contacts.map((contact) => contact.id));
  const debtIds = new Set(state.debts.map((debt) => debt.id));
  const allIds = [
    ...state.contacts.map((contact) => contact.id),
    ...state.debts.map((debt) => debt.id),
    ...state.pays.map((payment) => payment.id),
  ];
  const duplicateIds = allIds.length - new Set(allIds).size;
  if (duplicateIds > 0)
    issues.push({ type: "duplicateIds", count: duplicateIds });

  const orphanPayments = state.pays.filter(
    (payment) => !debtIds.has(payment.d),
  ).length;
  if (orphanPayments > 0)
    issues.push({ type: "orphanPayments", count: orphanPayments });

  const missingContacts = state.debts.filter(
    (debt) => !contactIds.has(debt.c),
  ).length;
  if (missingContacts > 0)
    issues.push({ type: "missingContacts", count: missingContacts });

  const balances = {};
  state.pays.forEach((payment) => {
    balances[payment.d] = (balances[payment.d] || 0) + payment.a;
  });
  const settledWithBalance = state.debts.filter(
    (debt) =>
      debt.settled && Math.abs(debt.ao + (balances[debt.id] || 0)) >= 0.005,
  ).length;
  if (settledWithBalance > 0)
    issues.push({ type: "settledWithBalance", count: settledWithBalance });

  const invalidDates = [
    ...state.debts.flatMap((debt) => [debt.di, debt.due, debt.closed]),
    ...state.pays.map((payment) => payment.dt),
  ].filter((value) => !validDate(value)).length;
  if (invalidDates > 0)
    issues.push({ type: "invalidDates", count: invalidDates });

  return issues;
};
