import assert from "node:assert/strict";
import {
  clearScroll,
  readScroll,
  scrollKey,
  writeScroll,
} from "../src/scroll-memory.js";
import { DEBT_TYPE_ORDER, cycleTab } from "../src/tab-cycle.js";

clearScroll();
assert.equal(readScroll("active", "to"), 0, "unknown tab starts at the top");
writeScroll("active", "to", 640);
assert.equal(readScroll("active", "to"), 640, "offset is remembered per tab");
assert.equal(
  readScroll("settled", "to"),
  0,
  "other tabs keep their own offset",
);
writeScroll("settled", "all", 120);
assert.equal(readScroll("settled", "all"), 120);
writeScroll("active", "to", -30);
assert.equal(readScroll("active", "to"), 0, "negative offsets are ignored");
writeScroll("active", "to", "480");
assert.equal(readScroll("active", "to"), 480, "numeric strings are accepted");
writeScroll("active", "to", 0);
assert.equal(
  readScroll("active", "to"),
  0,
  "returning to the top clears the entry",
);
assert.equal(scrollKey("active", "by"), "active:by");
clearScroll();
assert.equal(readScroll("active", "to"), 0, "clear drops every tab");

assert.equal(cycleTab(DEBT_TYPE_ORDER, "to", 1), "by");
assert.equal(cycleTab(DEBT_TYPE_ORDER, "by", 1), "all");
assert.equal(
  cycleTab(DEBT_TYPE_ORDER, "all", 1),
  "to",
  "cycling wraps forward",
);
assert.equal(
  cycleTab(DEBT_TYPE_ORDER, "to", -1),
  "all",
  "cycling wraps backward",
);
assert.equal(cycleTab(DEBT_TYPE_ORDER, "by", -1), "to");
assert.equal(
  cycleTab(DEBT_TYPE_ORDER, "other", 1),
  "other",
  "unknown keys stay put",
);

console.log("ok - scroll memory and tab cycling");
