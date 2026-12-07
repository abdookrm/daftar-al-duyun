import assert from "node:assert/strict";
import {
  DEFAULT_CURRENCY,
  currencyOf,
  dateLabel,
  formatAmount,
  isIsoDate,
} from "../src/format.js";
import { buildContactStatementCsv } from "../src/statement-core.js";

const state = {
  settings: { currency: "usd" },
  contacts: [{ id: 1, n: "أحمد", ph: "0912345678" }],
  debts: [
    {
      id: 10,
      c: 1,
      debtor: 1,
      desc: "بضاعة",
      ao: 1000,
      di: "2026-12-01",
    },
    {
      id: 11,
      c: 1,
      debtor: 0,
      desc: "سلفة",
      ao: 500,
      di: "2026-12-02",
    },
  ],
  pays: [
    { id: 20, d: 10, a: -200, dt: "2026-12-03", n: "دفعة أولى" },
    { id: 21, d: 11, a: 100, dt: "2026-12-04", n: "رد جزئي" },
  ],
};

assert.equal(DEFAULT_CURRENCY, "SDG");
assert.equal(currencyOf(state), "USD");
assert.equal(currencyOf({}), "SDG");
assert.equal(formatAmount(-1234.5, "SDG"), "-1,234.5 SDG");
assert.equal(dateLabel("2026-12-07"), "07/12/2026");
assert.equal(isIsoDate("2026-12-07"), true);
assert.equal(isIsoDate("2026-13-07"), false);
assert.equal(isIsoDate(""), false);

const csv = buildContactStatementCsv(state, 1, { lang: "ar" });
assert.ok(csv.startsWith("\uFEFF"));
assert.ok(csv.includes("أحمد"));
assert.ok(csv.includes("0912345678"));
assert.ok(csv.includes("USD"));
assert.ok(csv.includes("بضاعة"));
assert.ok(csv.includes("سلفة"));
assert.ok(csv.includes("دفعة أولى"));
assert.ok(csv.includes("رد جزئي"));
assert.ok(csv.includes("1,000 USD"));
assert.ok(csv.includes("-200 USD"));
assert.ok(csv.includes("500 USD"));
assert.ok(csv.includes("100 USD"));

const english = buildContactStatementCsv(state, 1, { lang: "en" });
assert.ok(english.includes("Account statement"));
assert.ok(english.includes("Owed to me"));
assert.ok(english.includes("I owe"));

const missing = (() => {
  try {
    buildContactStatementCsv(state, 99);
    return false;
  } catch {
    return true;
  }
})();
assert.equal(missing, true);

console.log("ok - statement CSV includes contact, debts, payments, currency, and summary");
console.log("ok - formatting and date validation reject invalid values");
console.log("3/3 passed");
