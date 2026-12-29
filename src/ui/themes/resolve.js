import {
  THEME_FAMILIES,
  DEFAULT_THEME_STYLE,
  DEFAULT_THEME_MODE,
} from "./families.js";
import { THEMES, resolveFamilyId } from "./registry.js";

export const normalizeThemeStyle = (value) =>
  resolveFamilyId(value) || DEFAULT_THEME_STYLE;

export const normalizeThemeMode = (value) =>
  value === "dark" || value === "auto" ? value : DEFAULT_THEME_MODE;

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
    family,
    mode,
    requestedMode,
    isDark: mode === "dark",
    flowAdd: palette.info,
    flowReduce: palette.warning,
  };
};

export const themeFamily = (id) =>
  THEME_FAMILIES.find((family) => family.id === id) || THEME_FAMILIES[0];

export const themeFamilyLabel = (id, lang = "ar") => {
  const family = themeFamily(resolveFamilyId(id) || id);
  return family.label[lang] || family.label.en || family.id;
};
