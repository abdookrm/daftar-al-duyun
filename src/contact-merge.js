export function mergeContactsInto(state, primaryId, otherIds) {
  const ids = new Set(otherIds);
  state.contacts = state.contacts.filter((contact) => !ids.has(contact.id));
  state.debts = state.debts.map((debt) =>
    ids.has(debt.c) ? { ...debt, c: primaryId } : debt,
  );
}
