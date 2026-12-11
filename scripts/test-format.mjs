import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_CURRENCY,
  currencyOf,
  formatAmount,
  formatNumber,
  localDateKey,
  pad2,
} from "../src/format.js";
import {
  addDaysKey,
  addMonthsKey,
  dateOf,
  keyOf,
  rangeForPeriod,
} from "../src/analytics/dates.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

assert.equal(pad2(7), "07");
assert.equal(pad2("12"), "12");
assert.equal(localDateKey(new Date(2026, 11, 7)), "2026-12-07");
assert.equal(keyOf(new Date(2026, 0, 5)), "2026-01-05");
assert.equal(formatNumber(-1234.5), "1,234.5");
assert.equal(formatNumber("not-a-number"), "0");
assert.equal(formatAmount(-1234.5, "SDG"), "-1,234.5 SDG");
assert.equal(currencyOf({ settings: { currency: "usd" } }), "USD");
assert.equal(currencyOf({ settings: { currency: "US" } }), DEFAULT_CURRENCY);

assert.equal(dateOf("2026-02-29"), null);
assert.equal(dateOf("2024-02-29")?.getDate(), 29);
assert.equal(addDaysKey("2026-12-31", 1), "2027-01-01");
assert.equal(addMonthsKey("2026-01-31", 1), "2026-02-28");
assert.deepEqual(rangeForPeriod("month", "2026-12-07", "2026-12-07"), {
  start: "2026-12-01",
  end: "2026-12-07",
});

const sourceRoot = path.join(root, "src");
const collect = (directory, files = []) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(full, files);
    else if (entry.name.endsWith(".js")) files.push(full);
  }
  return files;
};

const duplicateDefinitions = collect(sourceRoot).filter((file) => {
  if (path.relative(root, file) === path.join("src", "format.js")) return false;
  const source = fs.readFileSync(file, "utf8");
  return (
    /const\s+localDateKey\s*=/.test(source) ||
    /const\s+pad\s*=\s*\(value\)\s*=>\s*String\(value\)\.padStart/.test(source)
  );
});
assert.deepEqual(
  duplicateDefinitions.map((file) => path.relative(root, file)),
  [],
  "date helpers must live only in src/format.js",
);

console.log("ok - shared date keys, number and currency formatting");
console.log("ok - month/day arithmetic handles leap years and month ends");
console.log(
  "ok - no duplicate local date or pad helpers outside src/format.js",
);
console.log("3/3 passed");
