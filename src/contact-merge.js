export function mergeContactsInto(state, primaryId, otherIds) {
  const primary = Number(primaryId);
  const ids = new Set(
    [...(otherIds || [])]
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id) && id !== primary),
  );
  state.contacts = state.contacts.filter(
    (contact) => !ids.has(Number(contact.id)),
  );
  state.debts = state.debts.map((debt) =>
    ids.has(Number(debt.c)) ? { ...debt, c: primary } : debt,
  );
}
