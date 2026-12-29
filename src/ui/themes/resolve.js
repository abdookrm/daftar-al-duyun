import {
  THEME_FAMILIES,
  DEFAULT_THEME_STYLE,
  DEFAULT_THEME_MODE,
} from "./families.js";
import { THEMES } from "./registry.js";
import { blendColor, ensureContrast } from "../contrast.js";

export const normalizeThemeStyle = (value) =>
  THEMES[value] ? value : DEFAULT_THEME_STYLE;

export const normalizeThemeMode = (value) =>
  value === "dark" || value === "auto" ? value : DEFAULT_THEME_MODE;

// Text drawn on a tinted surface: the token is a fill colour, so the readable
// variant keeps its hue and moves only as far as AA needs.
const textTokens = (palette, isDark) => {
  const surface = (key) => blendColor(palette[key], palette.bg) || palette[key];
  const card = surface("card");
  const fix = (color, surfaces) => ensureContrast(color, surfaces, 4.5, isDark);
  const soft = {
    posSoft: surface("posSoft"),
    negSoft: surface("negSoft"),
    priSoft: surface("priSoft"),
    soft: surface("soft"),
  };
  return {
    priText: fix(palette.pri, [card, soft.priSoft]),
    successText: fix(palette.success, [card, soft.posSoft]),
    warningText: fix(palette.warning, [card, soft.soft]),
    dangerText: fix(palette.danger, [card, soft.negSoft]),
    infoText: fix(palette.info, [card, soft.priSoft]),
    mut: fix(palette.mut, [
      card,
      surface("bg"),
      surface("cardAlt"),
      surface("input"),
      surface("elevated"),
      soft.posSoft,
      soft.negSoft,
      soft.priSoft,
      soft.soft,
    ]),
  };
};

export const resolveTheme = (settings = {}, systemMode = "light") => {
  const source =
    typeof settings === "string" ? { theme: settings } : settings || {};
  const requestedMode = normalizeThemeMode(source.theme);
  const mode =
    requestedMode === "auto"
      ? systemMode === "dark"
        ? "dark"
        : "light"
      : requestedMode;
  const family = normalizeThemeStyle(source.themeStyle);
  const palette = THEMES[family][mode] || THEMES.material[mode];
  return {
    ...palette,
    ...textTokens(palette, mode === "dark"),
    family,
    mode,
    requestedMode,
    isDark: mode === "dark",
    frosted: Boolean(palette.glass) || family === "transparent",
    flowAdd: palette.info,
    flowReduce: palette.warning,
  };
};

export const themeFamily = (id) =>
  THEME_FAMILIES.find((family) => family.id === id) || THEME_FAMILIES[0];

export const themeFamilyLabel = (id, lang = "ar") =>
  themeFamily(id).label[lang === "ar" ? "ar" : "en"];
