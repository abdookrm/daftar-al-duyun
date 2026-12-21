import assert from "node:assert/strict";
import {
  convertAmount,
  debtCurrency,
  groupDebtsByCurrency,
} from "../src/currency-model.js";

const state = { settings: { currency: "SDG" } };
const debts = [
  { id: 1, currency: "USD", ao: 100 },
  { id: 2, ao: 200 },
  { id: 3, currency: "usd", ao: 50 },
  { id: 4, currency: "INVALID", ao: 75 },
];

assert.equal(debtCurrency(debts[0], state), "USD");
assert.equal(debtCurrency(debts[1], state), "SDG");
assert.equal(debtCurrency(debts[2], state), "USD");
assert.equal(debtCurrency(debts[3], state), "SDG");
assert.equal(debtCurrency({ currency: "EUR" }, { settings: {} }), "EUR");

const groups = groupDebtsByCurrency(debts, state);
assert.deepEqual([...groups.keys()].sort(), ["SDG", "USD"]);
assert.equal(groups.get("USD").length, 2);
assert.equal(groups.get("SDG").length, 2);
assert.equal(debts[0].currency, "USD");
assert.equal(debts[1].currency, undefined);

assert.equal(convertAmount(10, 600), 6000);
assert.equal(convertAmount(10.555, 2.5), 26.39);
assert.equal(convertAmount(10, 0), 0);
assert.equal(convertAmount("bad", 2), 0);
assert.equal(convertAmount(10, "bad"), 0);

console.log("ok - per-debt currency helpers and conversion groundwork");
