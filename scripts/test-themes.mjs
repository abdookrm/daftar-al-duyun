import assert from "node:assert/strict";
import {
  THEME_FAMILIES,
  THEMES,
  resolveTheme,
  themeFamilyLabel,
} from "../src/ui/themes.js";

const required = [
  "bg",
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
  "glass",
  "frosted",
  "glassBorder",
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

assert.equal(THEME_FAMILIES.length, 12);
assert.deepEqual(
  THEME_FAMILIES.map((family) => family.id),
  [
    "material",
    "paper",
    "vibrant",
    "transparent",
    "glass",
    "emerald",
    "android",
    "ios",
    "windows",
    "slate",
    "sand",
    "ink",
  ],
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
  }
}

assert.equal(
  resolveTheme({ theme: "auto", themeStyle: "glass" }, "dark").mode,
  "dark",
);
assert.equal(
  resolveTheme({ theme: "auto", themeStyle: "glass" }, "light").mode,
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

console.log(`ok - ${Object.keys(THEMES).length} theme families and 2 modes`);
