export const TRASH_LIMIT = 50;
export const AUDIT_LIMIT = 500;

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const clone = (value) =>
  value && typeof value === "object" ? JSON.parse(JSON.stringify(value)) : value;

const hasId = (list, id) =>
  (Array.isArray(list) ? list : []).some(
    (item) => Number(item?.id) === Number(id),
  );

const idInUse = (state, id) =>
  hasId(state.contacts, id) ||
  hasId(state.debts, id) ||
  hasId(state.pays, id);

const nextId = (state) => {
  let current = Math.max(1, num(state.nid));
  while (idInUse(state, current)) current += 1;
  state.nid = current + 1;
  return current;
};

const allocateId = (state, id) => {
  const value = Number(id);
  return Number.isFinite(value) && value > 0 && !idInUse(state, value)
    ? value
    : nextId(state);
};

export const makeTrashEntry = ({ kind, label, data, at, id } = {}) => ({
  id: String(id || `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
  at: String(at || new Date().toISOString()),
  kind: ["contact", "debt", "payment"].includes(kind) ? kind : "debt",
  label: String(label || ""),
  data: clone(data || {}),
});

export const normalizeTrash = (input) =>
  (Array.isArray(input) ? input : [])
    .filter((entry) => entry && typeof entry === "object" && entry.data)
    .map((entry) =>
      makeTrashEntry({
        id: entry.id,
        at: entry.at,
        kind: entry.kind,
        label: entry.label,
        data: entry.data,
      }),
    )
    .slice(0, TRASH_LIMIT);

export const addTrashEntry = (state, entry) => {
  state.trash = normalizeTrash([makeTrashEntry(entry), ...(state.trash || [])]);
  return state.trash[0];
};

export const removeTrashEntry = (state, entryId) => {
  state.trash = (state.trash || []).filter(
    (entry) => String(entry.id) !== String(entryId),
  );
};

const restoreContact = (state, data) => {
  const contact = data?.contact;
  if (!contact) return { restored: 0, skipped: 1 };
  const contactId = allocateId(state, contact.id);
  state.contacts.push({ ...clone(contact), id: contactId });
  let restored = 1;
  let skipped = 0;
  const debtIds = new Map();
  for (const debt of Array.isArray(data.debts) ? data.debts : []) {
    const oldId = Number(debt.id);
    const debtId = allocateId(state, oldId);
    debtIds.set(oldId, debtId);
    state.debts.push({ ...clone(debt), id: debtId, c: contactId });
    restored += 1;
  }
  for (const payment of Array.isArray(data.pays) ? data.pays : []) {
    const oldDebtId = Number(payment.d);
    const debtId = debtIds.get(oldDebtId);
    if (!debtId) {
      skipped += 1;
      continue;
    }
    const paymentId = allocateId(state, payment.id);
    state.pays.push({ ...clone(payment), id: paymentId, d: debtId });
    restored += 1;
  }
  return { restored, skipped };
};

const restoreDebt = (state, data) => {
  const debt = data?.debt;
  if (!debt) return { restored: 0, skipped: 1 };
  if (!hasId(state.contacts, debt.c)) return { restored: 0, skipped: 1 };
  const oldId = Number(debt.id);
  const debtId = allocateId(state, oldId);
  state.debts.push({ ...clone(debt), id: debtId });
  let restored = 1;
  let skipped = 0;
  for (const payment of Array.isArray(data.pays) ? data.pays : []) {
    const paymentId = allocateId(state, payment.id);
    state.pays.push({ ...clone(payment), id: paymentId, d: debtId });
    restored += 1;
  }
  return { restored, skipped };
};

const restorePayment = (state, data) => {
  const payment = data?.payment;
  if (!payment) return { restored: 0, skipped: 1 };
  if (!hasId(state.debts, payment.d)) return { restored: 0, skipped: 1 };
  const paymentId = allocateId(state, payment.id);
  state.pays.push({ ...clone(payment), id: paymentId });
  return { restored: 1, skipped: 0 };
};

export const restoreTrashEntry = (state, entryId) => {
  const entry = (state.trash || []).find(
    (item) => String(item.id) === String(entryId),
  );
  if (!entry) return { restored: 0, skipped: 1, entry: null };
  const result =
    entry.kind === "contact"
      ? restoreContact(state, entry.data)
      : entry.kind === "payment"
        ? restorePayment(state, entry.data)
        : restoreDebt(state, entry.data);
  if (result.restored) removeTrashEntry(state, entryId);
  return { ...result, entry };
};

export const makeAuditEntry = ({
  actor = "",
  action = "update",
  details = "",
  target = "",
  at,
  id,
} = {}) => ({
  id: String(id || `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
  at: String(at || new Date().toISOString()),
  actor: String(actor || ""),
  action: String(action || "update"),
  details: String(details || ""),
  target: String(target || ""),
});

export const normalizeAudit = (input) =>
  (Array.isArray(input) ? input : [])
    .filter((entry) => entry && typeof entry === "object")
    .map((entry) =>
      makeAuditEntry({
        id: entry.id,
        at: entry.at,
        actor: entry.actor,
        action: entry.action,
        details: entry.details,
        target: entry.target,
      }),
    )
    .slice(-AUDIT_LIMIT);

export const appendAudit = (state, entry) => {
  const next = makeAuditEntry(entry);
  const kept = Array.isArray(state.audit)
    ? state.audit.slice(-(AUDIT_LIMIT - 1))
    : [];
  kept.push(next);
  state.audit = kept;
  return next;
};
