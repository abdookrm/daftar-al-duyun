import assert from "node:assert/strict";
import {
  THEME_FAMILIES,
  THEMES,
  THEME_ALIASES,
  resolveTheme,
  themeFamilyLabel,
} from "../src/ui/themes.js";
import { RADIUS } from "../src/ui/themes/scales.js";

const required = [
  "bg",
  "divider",
  "priText",
  "successText",
  "warningText",
  "dangerText",
  "infoText",
  "radiusXs",
  "elev",
  "card",
  "cardAlt",
  "input",
  "bd",
  "tx",
  "mut",
  "mutBtn",
  "soft",
  "pri",
  "onPri",
  "priSoft",
  "posSoft",
  "negSoft",
  "overlay",
  "elevated",
  "shadow",
  "radius",
  "radiusSm",
  "radiusLg",
  "li",
  "ali",
  "success",
  "warning",
  "danger",
  "info",
  "chart",
  "flowAdd",
  "flowReduce",
  "family",
  "mode",
  "isDark",
];

const parseColor = (value) => {
  if (value.startsWith("rgba(") || value.startsWith("rgb(")) {
    const parts = value
      .slice(value.indexOf("(") + 1, -1)
      .split(",")
      .map((part) => Number(part.trim()));
    return [parts[0], parts[1], parts[2], parts[3] ?? 1];
  }
  const hex = value.replace("#", "");
  const size = hex.length === 3 ? 1 : 2;
  const channels = [0, 1, 2].map((index) => {
    const part = hex.slice(index * size, index * size + size);
    return parseInt(size === 1 ? part + part : part, 16);
  });
  return [...channels, 1];
};

const composite = (front, back) => {
  const [r, g, b, a] = parseColor(front);
  const [br, bg, bb] = parseColor(back);
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a)];
};

const distance = (left, right) => {
  const a = parseColor(left);
  const b = parseColor(right);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};

const luminance = (color) => {
  const [r, g, b] = Array.isArray(color) ? color : parseColor(color);
  const channels = [r, g, b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};

const contrast = (left, right, background) => {
  const leftColor = background ? composite(left, background) : left;
  const rightColor = background ? composite(right, background) : right;
  const a = luminance(leftColor);
  const b = luminance(rightColor);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

assert.equal(THEME_FAMILIES.length, 8);
assert.deepEqual(
  THEME_FAMILIES.map((family) => family.id),
  ["material", "paper", "sand", "emerald", "slate", "ink", "windows", "contrast"],
);
assert.deepEqual(
  Object.keys(THEMES),
  THEME_FAMILIES.map((family) => family.id),
  "registry and picker must list the same families",
);

for (const family of THEME_FAMILIES) {
  for (const mode of ["light", "dark"]) {
    const theme = resolveTheme({ theme: mode, themeStyle: family.id }, mode);
    for (const key of required)
      assert.ok(key in theme, `${family.id}/${mode}: ${key}`);
    assert.equal(theme.family, family.id);
    assert.equal(theme.mode, mode);
    assert.equal(theme.isDark, mode === "dark");
    assert.equal(theme.chart.length, 6);
    assert.equal(new Set(theme.chart).size, theme.chart.length);
    assert.notEqual(theme.flowAdd, theme.flowReduce);
    assert.ok(
      distance(theme.flowAdd, theme.flowReduce) >= 100,
      `${family.id}/${mode}: flow colors are too similar`,
    );
    assert.ok(
      contrast(theme.tx, theme.card, theme.bg) >= 4.5,
      `${family.id}/${mode}: text contrast`,
    );
    assert.ok(
      contrast(theme.tx, theme.bg) >= 4.5,
      `${family.id}/${mode}: bg contrast`,
    );
    assert.ok(
      contrast(theme.onPri, theme.pri) >= 4.5,
      `${family.id}/${mode}: primary contrast`,
    );
    // A control boundary is a shape, not decoration (WCAG 1.4.11).
    assert.ok(
      contrast(theme.bd, theme.card, theme.bg) >= 3,
      `${family.id}/${mode}: control edge`,
    );
    assert.ok(
      contrast(theme.mut, theme.soft, theme.bg) >= 4.5,
      `${family.id}/${mode}: muted text on tint`,
    );
    assert.ok(
      contrast(theme.divider, theme.card, theme.bg) <= theme.dividerCeiling,
      `${family.id}/${mode}: divider is too loud`,
    );
    assert.equal(
      theme.glass,
      null,
      `${family.id}/${mode}: the solid section carries no pane`,
    );
    assert.equal(theme.radius, RADIUS.md);
    assert.equal(theme.radiusSm, RADIUS.sm);
    assert.equal(theme.radiusLg, RADIUS.lg);
  }
}

for (const [retired, survivor] of Object.entries(THEME_ALIASES)) {
  assert.equal(
    resolveTheme({ themeStyle: retired }).family,
    survivor,
    `${retired} must keep resolving after retirement`,
  );
}
assert.equal(
  resolveTheme({ theme: "auto", themeStyle: "slate" }, "dark").mode,
  "dark",
);
assert.equal(
  resolveTheme({ theme: "auto", themeStyle: "slate" }, "light").mode,
  "light",
);
assert.equal(
  resolveTheme({ theme: "invalid", themeStyle: "invalid" }).family,
  "material",
);
assert.equal(
  resolveTheme({ theme: "invalid", themeStyle: "invalid" }).mode,
  "light",
);
assert.equal(themeFamilyLabel("paper", "ar"), "ورقي");
assert.equal(themeFamilyLabel("paper", "en"), "Paper");

// The section is an axis over the families, not a family of its own: every
// family has to answer in both sections, and the pane tokens have to move with
// it.
let sectionsChecked = 0;
for (const family of Object.keys(THEMES)) {
  for (const mode of ["light", "dark"]) {
    const solid = resolveTheme({ theme: mode, themeStyle: family }, mode);
    const glass = resolveTheme(
      {
        theme: mode,
        themeStyle: family,
        themeMaterial: "glass",
        themeGlass: 3,
      },
      mode,
    );
    assert.equal(solid.material, "solid");
    assert.equal(solid.glass, null);
    assert.equal(
      solid.cardPane,
      solid.card,
      "the solid section keeps opaque cards",
    );
    assert.equal(solid.paneEdge, solid.divider);
    assert.equal(glass.material, "glass");
    assert.equal(
      glass.family,
      solid.family,
      "the section never changes family",
    );
    assert.equal(glass.mode, solid.mode, "the section never changes mode");
    assert.match(glass.cardPane, /^rgba\(/, "glass cards are translucent");
    assert.notEqual(glass.paneEdge, glass.divider, "the pane edge is specular");
    sectionsChecked += 1;
  }
}
assert.equal(
  resolveTheme({ themeMaterial: "glass" }).glass.degree,
  3,
  "an unset degree lands on the middle of the scale",
);
assert.equal(
  resolveTheme({ themeMaterial: "glass", themeGlass: 5 }).glass.alpha <
    resolveTheme({ themeMaterial: "glass", themeGlass: 1 }).glass.alpha,
  true,
  "a higher degree is a thinner pane",
);

console.log(`ok - ${Object.keys(THEMES).length} theme families and 2 modes`);
console.log(
  `ok - ${sectionsChecked} family/mode pairs answer in both sections`,
);
