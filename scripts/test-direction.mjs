import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  alignEndFor,
  alignStartFor,
  bidiIsolate,
  isolatePhoneNumbers,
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

  const endPhysical = physical === "left" ? "right" : "left";
  assert.equal(
    androidPhysical(
      textAlignFor(dir === "rtl" ? "ltr" : "rtl", nativeRTL, "android"),
      nativeRTL,
    ),
    endPhysical,
    `end alignment for ${dir} lands on ${endPhysical}`,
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

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sources = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".js")) sources.push(full);
  }
};
walk(path.join(root, "src"));
sources.push(path.join(root, "App.js"));

const allowed = new Set([
  path.join(root, "src/ui/direction.js"),
  path.join(root, "src/ui/theme.js"),
]);
const ternary =
  /(textAlign|alignItems|alignSelf|justifyContent|flexDirection):\s[^,\n]*\?\s"(left|right|row|row-reverse|flex-start|flex-end)"\s:\s"(left|right|row|row-reverse|flex-start|flex-end)"/;
const offenders = sources
  .filter((file) => !allowed.has(file))
  .filter((file) => ternary.test(fs.readFileSync(file, "utf8")))
  .map((file) => path.relative(root, file));

assert.deepEqual(
  offenders,
  [],
  `use textAlignOf/alignStartOf instead of direction ternaries: ${offenders.join(", ")}`,
);

// Long amounts and phone numbers must stay readable on narrow phones: the
// customer summary stacks below the breakpoint, and "+<digits>" is isolated so
// the plus cannot jump to the end of an RTL sentence.
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const contactScreen = read("src/screens/ContactScreen.js");
assert.match(contactScreen, /const stacked = screenWidth < \d+;/);
assert.match(contactScreen, /flexDirection: rowDirectionOf\(dir\)/);
assert.match(
  read("src/ui/components.js"),
  /flexDirection: rowDirectionOf\("ltr"\)/,
);
assert.match(read("src/ui/Modals.js"), /isolatePhoneNumbers\(/);
assert.equal(
  isolatePhoneNumbers("أدخل الرقم، مثال: 249900000000+"),
  "أدخل الرقم، مثال: 249900000000+",
  "isolatePhoneNumbers leaves text without a plus untouched",
);
assert.equal(
  isolatePhoneNumbers("prefix +249912345678"),
  "prefix \u2068+249912345678\u2069",
);

console.log("ok - direction helpers resolve the same side on every platform");
