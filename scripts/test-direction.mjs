import assert from "node:assert/strict";
import {
  alignEndFor,
  alignStartFor,
  bidiIsolate,
  joinBidi,
  rowDirectionFor,
  textAlignFor,
} from "../src/ui/direction.js";

const combos = [
  { dir: "ltr", nativeRTL: false, physical: "left" },
  { dir: "ltr", nativeRTL: true, physical: "left" },
  { dir: "rtl", nativeRTL: false, physical: "right" },
  { dir: "rtl", nativeRTL: true, physical: "right" },
];

// Android resolves the token against the layout direction, so the token and the
// rendered side disagree whenever the device and the app languages differ.
const androidPhysical = (token, nativeRTL) =>
  token === "left"
    ? nativeRTL
      ? "right"
      : "left"
    : nativeRTL
      ? "left"
      : "right";

for (const { dir, nativeRTL, physical } of combos) {
  const token = textAlignFor(dir, nativeRTL, "android");
  assert.equal(
    androidPhysical(token, nativeRTL),
    physical,
    `android ${dir} on ${nativeRTL ? "rtl" : "ltr"} device aligns ${physical}`,
  );

  const webToken = textAlignFor(dir, nativeRTL, "web");
  assert.equal(webToken, physical, `web ${dir} aligns ${physical}`);
  assert.equal(
    textAlignFor(dir, nativeRTL, "ios"),
    physical,
    `ios ${dir} aligns ${physical}`,
  );

  const matches = (dir === "rtl") === nativeRTL;
  assert.equal(
    rowDirectionFor(dir, nativeRTL),
    matches ? "row" : "row-reverse",
    `row order for ${dir} on ${nativeRTL ? "rtl" : "ltr"} device`,
  );
  assert.equal(
    alignStartFor(dir, nativeRTL),
    matches ? "flex-start" : "flex-end",
  );
  assert.equal(
    alignEndFor(dir, nativeRTL),
    matches ? "flex-end" : "flex-start",
  );
}

assert.equal(bidiIsolate(500), "\u2068500\u2069");
assert.equal(bidiIsolate(""), "");
assert.equal(bidiIsolate(null), "");
assert.equal(
  joinBidi(["SDG", "", "100%"]),
  "\u2068SDG\u2069 · \u2068100%\u2069",
);
assert.equal(joinBidi([]), "");

console.log("ok - direction helpers resolve the same side on every platform");
