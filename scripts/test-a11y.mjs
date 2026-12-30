import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as parser from "@babel/parser";
import traverseModule from "@babel/traverse";
import { THEMES } from "../src/ui/themes/registry.js";
import { resolveTheme } from "../src/ui/themes/resolve.js";
import { RADIUS_VALUES } from "../src/ui/themes/scales.js";
import {
  blendColor,
  contrastRatio,
  mixColor,
  parseColor,
  readableTextColor,
} from "../src/ui/contrast.js";
import {
  GLASS_DEGREES,
  glassWorstContrast,
  normalizeGlassDegree,
} from "../src/ui/themes/glass.js";

const traverse = traverseModule.default || traverseModule;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIN_CONTRAST = 4.5;
const CONTROL_CONTRAST = 3;
const TYPE_FLOOR = 12;
const RADIUS_ALLOWED = new Set([...RADIUS_VALUES, 999]);

let checkedPairs = 0;
let checkedSurfaces = 0;
for (const family of Object.keys(THEMES)) {
  for (const mode of ["light", "dark"]) {
    const theme = resolveTheme({ theme: mode, themeStyle: family }, mode);
    const at = (key) => blendColor(theme[key], theme.bg) || theme[key];
    const card = at("card");
    const input = at("input");
    const pairs = [
      ["body/card", theme.tx, card, MIN_CONTRAST],
      ["body/background", theme.tx, theme.bg, MIN_CONTRAST],
      ["muted/card", theme.mut, card, MIN_CONTRAST],
      ["muted/background", theme.mut, theme.bg, MIN_CONTRAST],
      ["primary button", theme.onPri, theme.pri, MIN_CONTRAST],
      [
        "secondary button",
        readableTextColor(theme.mutBtn),
        theme.mutBtn,
        MIN_CONTRAST,
      ],
      [
        "success button",
        readableTextColor(theme.success),
        theme.success,
        MIN_CONTRAST,
      ],
      [
        "danger button",
        readableTextColor(theme.danger),
        theme.danger,
        MIN_CONTRAST,
      ],
      // Text on the tinted surfaces the app actually paints. The fill tokens
      // are tuned to carry white, so labels use the derived text variants.
      ["muted/alt", theme.mut, at("cardAlt"), MIN_CONTRAST],
      ["muted/input", theme.mut, input, MIN_CONTRAST],
      ["muted/soft", theme.mut, at("soft"), MIN_CONTRAST],
      ["muted/positive", theme.mut, at("posSoft"), MIN_CONTRAST],
      ["muted/negative", theme.mut, at("negSoft"), MIN_CONTRAST],
      ["muted/accent", theme.mut, at("priSoft"), MIN_CONTRAST],
      ["accent text/card", theme.priText, card, MIN_CONTRAST],
      ["accent text/tint", theme.priText, at("priSoft"), MIN_CONTRAST],
      ["success text/card", theme.successText, card, MIN_CONTRAST],
      ["success text/tint", theme.successText, at("posSoft"), MIN_CONTRAST],
      ["danger text/card", theme.dangerText, card, MIN_CONTRAST],
      ["danger text/tint", theme.dangerText, at("negSoft"), MIN_CONTRAST],
      ["warning text/card", theme.warningText, card, MIN_CONTRAST],
      ["warning text/tint", theme.warningText, at("soft"), MIN_CONTRAST],
      ["info text/tint", theme.infoText, at("priSoft"), MIN_CONTRAST],
      // WCAG 1.4.11: a control boundary is not decoration.
      ["control edge/card", theme.bd, card, CONTROL_CONTRAST],
      ["control edge/input", theme.bd, input, CONTROL_CONTRAST],
      ["control edge/background", theme.bd, theme.bg, CONTROL_CONTRAST],
    ];
    for (const [name, foreground, surface, min] of pairs) {
      const ratio = contrastRatio(foreground, surface);
      checkedPairs += 1;
      assert.ok(
        ratio >= min,
        `${family}/${mode} ${name} contrast ${ratio.toFixed(2)} < ${min}`,
      );
    }
    const separation = [
      ["card/background", card, theme.bg, 1.06],
      ["soft/card", at("soft"), card, 1.03],
      // An input may share the card fill only if its edge carries the shape;
      // otherwise the surface itself has to.
      [
        "input/card",
        input,
        card,
        contrastRatio(theme.bd, card) >= 3 ? 1 : 1.03,
      ],
    ];
    for (const [name, first, second, min] of separation) {
      checkedSurfaces += 1;
      const ratio = contrastRatio(first, second);
      assert.ok(
        ratio >= min,
        `${family}/${mode} ${name} separation ${ratio.toFixed(3)} < ${min}`,
      );
    }
    // A separator has two failure modes: invisible, or as loud as a control
    // edge. Both are noise, in opposite directions.
    const divider = contrastRatio(theme.divider, card);
    assert.ok(
      divider >= 1.3,
      `${family}/${mode} divider ${divider.toFixed(2)} is under 1.3`,
    );
    assert.ok(
      divider <= theme.dividerCeiling,
      `${family}/${mode} divider ${divider.toFixed(2)} is louder than ${theme.dividerCeiling}`,
    );
  }
}

// The glass section cannot compare two fixed colours: its pane sits on a
// blurred backdrop that can be anything. Both extremes are checked per degree,
// and the degrees themselves have to stay ordered.
let checkedGlass = 0;
for (const family of Object.keys(THEMES)) {
  for (const mode of ["light", "dark"]) {
    let previousAlpha = 1;
    for (const degree of GLASS_DEGREES) {
      const theme = resolveTheme(
        {
          theme: mode,
          themeStyle: family,
          themeMaterial: "glass",
          themeGlass: degree,
        },
        mode,
      );
      assert.ok(theme.glass, `${family}/${mode} degree ${degree} has no glass`);
      const { alpha, tint, muted, body } = theme.glass;
      assert.ok(
        alpha < previousAlpha,
        `${family}/${mode} degree ${degree} is not thinner than the degree below`,
      );
      previousAlpha = alpha;
      const pairs = [
        ["body", body, MIN_CONTRAST],
        ["muted", muted, MIN_CONTRAST],
        ["token muted", theme.mut, MIN_CONTRAST],
      ];
      for (const [name, color, min] of pairs) {
        checkedGlass += 1;
        const worst = glassWorstContrast(tint, alpha, color);
        assert.ok(
          worst >= min,
          `${family}/${mode} glass degree ${degree} ${name} ${worst.toFixed(2)} < ${min} over an unknown backdrop`,
        );
      }
      // Cards inside a pane are translucent: the text still lands on the pane
      // composite, never on a raw surface.
      const pane = mixColor("#000000", tint, alpha);
      const paneCard = mixColor(pane, theme.card, 0.55);
      checkedGlass += 1;
      assert.ok(
        contrastRatio(theme.tx, paneCard) >= MIN_CONTRAST,
        `${family}/${mode} glass degree ${degree} body on pane card is unreadable`,
      );
    }
  }
}

// The ambient wash is a bounded gradient, so it can be measured: text must
// hold over the wash at full strength, over a card sitting on it, and over the
// pane that covers both.
let checkedWash = 0;
for (const family of Object.keys(THEMES)) {
  for (const mode of ["light", "dark"]) {
    const theme = resolveTheme(
      {
        theme: mode,
        themeStyle: family,
        themeMaterial: "glass",
        themeGlass: 5,
      },
      mode,
    );
    assert.ok(theme.wash?.a && theme.wash?.b, `${family}/${mode} has no wash`);
    const peaks = [theme.wash.a, theme.wash.b]
      .map((tone) => blendColor(tone, theme.bg))
      .filter(Boolean);
    for (const peak of peaks) {
      const plain = `rgb(${peak.slice(0, 3).map(Math.round).join(",")})`;
      const card = blendColor(theme.cardPane, plain);
      const cards = `rgb(${card.slice(0, 3).map(Math.round).join(",")})`;
      const pairs = [
        ["body/wash", theme.tx, plain],
        ["muted/wash", theme.mut, plain],
        ["body/card on wash", theme.tx, cards],
        ["muted/card on wash", theme.mut, cards],
      ];
      for (const [name, text, surface] of pairs) {
        checkedWash += 1;
        const ratio = contrastRatio(text, surface);
        assert.ok(
          ratio >= MIN_CONTRAST,
          `${family}/${mode} ${name} ${ratio.toFixed(2)} < ${MIN_CONTRAST}`,
        );
      }
    }
    // The scrim is lighter in this section, so the pane's own tint has to
    // carry the separation from the page.
    assert.notEqual(
      theme.overlay,
      resolveTheme({ theme: mode, themeStyle: family }, mode).overlay,
      `${family}/${mode} keeps the heavy scrim in the glass section`,
    );
  }
}

assert.equal(normalizeGlassDegree(0), 3, "an unknown degree falls back to 3");
assert.equal(normalizeGlassDegree(99), 3, "an unknown degree falls back to 3");
assert.equal(
  resolveTheme({ theme: "light", themeStyle: "glass" }).material,
  "glass",
  "the retired glass family resolves into the glass section",
);
assert.equal(
  resolveTheme({ theme: "light", themeStyle: "transparent" }).material,
  "glass",
  "the retired transparent family resolves into the glass section",
);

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
const smallText = [];
const offScaleRadius = [];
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
    ObjectProperty(nodePath) {
      const key = nodePath.node.key.name || nodePath.node.key.value;
      const value = nodePath.node.value;
      if (value.type !== "NumericLiteral") return;
      const where = `${path.relative(root, file)}:${nodePath.node.loc.start.line}`;
      if (key === "fontSize" && value.value < TYPE_FLOOR)
        smallText.push(`${where} ${value.value}px`);
      if (key === "borderRadius" && !RADIUS_ALLOWED.has(value.value))
        offScaleRadius.push(`${where} ${value.value}px`);
    },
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
assert.deepEqual(
  smallText,
  [],
  `text below ${TYPE_FLOOR}px (Arabic needs the floor more than Latin does)`,
);
assert.deepEqual(
  offScaleRadius,
  [],
  `radii outside ${[...RADIUS_ALLOWED].join("/")}`,
);

console.log(
  `ok - ${checkedPairs} contrast pairs pass AA across ${Object.keys(THEMES).length} themes and 2 modes`,
);
console.log(`ok - ${checkedSurfaces} surface separations stay perceivable`);
console.log(
  `ok - ${checkedGlass} glass checks hold AA over an unknown backdrop`,
);
console.log(
  `ok - ${checkedWash} wash checks keep text readable on ambient light`,
);
console.log("ok - every icon-only touchable has an accessibilityLabel");
console.log(
  `ok - no text below ${TYPE_FLOOR}px and every radius is on the scale`,
);
console.log("3/3 passed");
