import { normalizeState } from "./state.js";

const hasData = (input) =>
  ["contacts", "debts", "pays", "customers", "tx"].some((key) =>
    Array.isArray(input?.[key]),
  );

export function parseBackupJson(text) {
  let input;
  try {
    input = JSON.parse(String(text || ""));
  } catch (error) {
    throw new Error("الملف ليس نسخة احتياطية JSON صالحة.");
  }
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("الملف ليس نسخة احتياطية JSON صالحة.");
  if (!hasData(input))
    throw new Error("الملف لا يحتوي بيانات دفتر الديون.");
  const state = normalizeState(input);
  return {
    contacts: state.contacts,
    debts: state.debts,
    pays: state.pays,
    warnings: {},
    adapter: Array.isArray(input.customers) ? "legacy-json" : null,
  };
}
