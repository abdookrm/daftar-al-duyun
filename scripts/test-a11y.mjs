import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as parser from "@babel/parser";
import traverseModule from "@babel/traverse";
import { THEMES } from "../src/ui/themes/registry.js";
import { resolveTheme } from "../src/ui/themes/resolve.js";
import {
  blendColor,
  contrastRatio,
  parseColor,
  readableTextColor,
} from "../src/ui/contrast.js";

const traverse = traverseModule.default || traverseModule;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN_CONTRAST = 4.5;

let checkedPairs = 0;
for (const family of Object.keys(THEMES)) {
  for (const mode of ["light", "dark"]) {
    const theme = resolveTheme({ theme: mode, themeStyle: family }, mode);
    const background = parseColor(theme.bg);
    const card = blendColor(theme.card, theme.bg);
    const tint = (key) => blendColor(theme[key], theme.bg);
    const pairs = [
      ["body/card", theme.tx, card],
      ["body/background", theme.tx, background],
      ["muted/card", theme.mut, card],
      ["muted/background", theme.mut, background],
      ["primary button", theme.onPri, theme.pri],
      ["secondary button", readableTextColor(theme.mutBtn), theme.mutBtn],
      ["success button", readableTextColor(theme.success), theme.success],
      ["danger button", readableTextColor(theme.danger), theme.danger],
      // Text on the tinted surfaces the app actually paints: amount tiles,
      // status chips, callouts. The fill tokens above are tuned to carry white,
      // so the readable variants are what a label may use.
      ["muted/alt", theme.mut, tint("cardAlt")],
      ["muted/input", theme.mut, tint("input")],
      ["muted/soft", theme.mut, tint("soft")],
      ["muted/positive", theme.mut, tint("posSoft")],
      ["muted/negative", theme.mut, tint("negSoft")],
      ["muted/accent", theme.mut, tint("priSoft")],
      ["accent text/card", theme.priText, card],
      ["accent text/tint", theme.priText, tint("priSoft")],
      ["success text/card", theme.successText, card],
      ["success text/tint", theme.successText, tint("posSoft")],
      ["danger text/card", theme.dangerText, card],
      ["danger text/tint", theme.dangerText, tint("negSoft")],
      ["warning text/card", theme.warningText, card],
      ["warning text/tint", theme.warningText, tint("soft")],
      ["info text/tint", theme.infoText, tint("priSoft")],
    ];
    for (const [name, foreground, surface] of pairs) {
      const ratio = contrastRatio(foreground, surface);
      checkedPairs += 1;
      assert.ok(
        ratio >= MIN_CONTRAST,
        `${family}/${mode} ${name} contrast ${ratio.toFixed(2)} < ${MIN_CONTRAST}`,
      );
    }
  }
}

const files = [];
const collect = (directory) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(full);
    else if (entry.name.endsWith(".js")) files.push(full);
  }
};
collect(path.join(root, "src"));
files.push(path.join(root, "App.js"));

const unlabeled = [];
for (const file of files) {
  const code = fs.readFileSync(file, "utf8");
  const ast = parser.parse(code, {
    sourceType: "module",
    plugins: [
      "jsx",
      "classProperties",
      "objectRestSpread",
      "optionalChaining",
      "nullishCoalescingOperator",
      "dynamicImport",
      "topLevelAwait",
    ],
  });
  traverse(ast, {
    JSXElement(nodePath) {
      const opening = nodePath.node.openingElement;
      const name =
        opening.name.type === "JSXIdentifier" ? opening.name.name : "";
      if (!["T", "TouchableOpacity"].includes(name)) return;
      const attributes = opening.attributes.filter(
        (attribute) => attribute.type === "JSXAttribute",
      );
      if (
        attributes.some(
          (attribute) => attribute.name.name === "accessibilityLabel",
        )
      )
        return;
      const hasIcon = nodePath.node.children.some(
        (child) =>
          child.type === "JSXElement" &&
          child.openingElement.name.type === "JSXIdentifier" &&
          child.openingElement.name.name === "Icon",
      );
      const hasText = nodePath.node.children.some(
        (child) => child.type === "JSXText" && child.value.trim(),
      );
      if (hasIcon && !hasText)
        unlabeled.push(
          `${path.relative(root, file)}:${opening.loc.start.line}`,
        );
    },
  });
}
assert.deepEqual(unlabeled, [], "icon-only touchables need accessibilityLabel");

console.log(
  `ok - ${checkedPairs} contrast pairs pass AA across ${Object.keys(THEMES).length} themes and 2 modes`,
);
console.log("ok - every icon-only touchable has an accessibilityLabel");
console.log("2/2 passed");
