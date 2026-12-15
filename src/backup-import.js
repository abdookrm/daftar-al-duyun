import { assertStateIntegrity, normalizeState } from "./state.js";

export const hasBackupData = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  if (Array.isArray(input.contacts)) return true;
  if (!Array.isArray(input.customers)) return false;
  return !(
    Array.isArray(input.tx) &&
    input.tx.length > 0 &&
    input.customers.length === 0
  );
};

export function parseBackupJson(text) {
  let input;
  try {
    input = JSON.parse(String(text || ""));
  } catch (error) {
    throw new Error("الملف ليس نسخة احتياطية JSON صالحة.");
  }
  if (!hasBackupData(input))
    throw new Error("الملف لا يحتوي بيانات دفتر الديون.");
  const state = normalizeState(input);
  assertStateIntegrity(state);
  return {
    contacts: state.contacts,
    debts: state.debts,
    pays: state.pays,
    settings: { currency: state.settings.currency },
    warnings: {},
    adapter: Array.isArray(input.customers) ? "legacy-json" : null,
  };
}
