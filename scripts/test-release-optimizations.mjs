import assert from "node:assert/strict";
import plugin from "../plugins/withReleaseOptimizations.js";

const { applyReleaseProperties, RELEASE_PROPERTIES } = plugin;

const applied = applyReleaseProperties([
  { type: "comment", value: "keep" },
  { type: "property", key: "expo.gif.enabled", value: "true" },
]);

for (const [key, value] of Object.entries(RELEASE_PROPERTIES)) {
  const match = applied.find((item) => item.key === key);
  assert.equal(match?.value, value, `${key} should be ${value}`);
}
assert.equal(
  applied.filter((item) => item.key === "expo.gif.enabled").length,
  1,
  "existing properties must be updated, not duplicated",
);
assert.equal(applied[0].value, "keep", "unrelated entries must be preserved");

const idempotent = applyReleaseProperties(applied);
assert.deepEqual(idempotent, applied, "plugin must be idempotent");

console.log("ok - release shrink and unused image format optimizations");
