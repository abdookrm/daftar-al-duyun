import {
  THEME_FAMILIES,
  DEFAULT_THEME_STYLE,
  DEFAULT_THEME_MODE,
} from "./families.js";
import { THEMES, resolveFamilyId } from "./registry.js";
import { withAlpha } from "../contrast.js";
import { buildGlass, normalizeGlassDegree } from "./glass.js";

export const normalizeThemeStyle = (value) =>
  resolveFamilyId(value) || DEFAULT_THEME_STYLE;

export const THEME_MATERIALS = ["solid", "glass"];

export const normalizeThemeMaterial = (value) =>
  value === "glass" ? "glass" : "solid";

export const normalizeThemeMode = (value) =>
  value === "dark" || value === "auto" ? value : DEFAULT_THEME_MODE;

const glassCache = new Map();

const glassFor = (family, mode, palette, degree) => {
  const key = `${family}:${mode}:${degree}`;
  const hit = glassCache.get(key);
  if (hit) return hit;
  const glass = buildGlass({
    tint: palette.card,
    muted: palette.mut,
    body: palette.tx,
    dark: palette.isDark,
    degree,
    accent: palette.pri,
    second: palette.info,
  });
  glassCache.set(key, glass);
  return glass;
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
  // The retired `glass` and `transparent` families were sections, not
  // palettes: their owners belong in the glass section of their new family.
  const legacyGlass =
    source.themeStyle === "glass" || source.themeStyle === "transparent";
  const material = source.themeMaterial
    ? normalizeThemeMaterial(source.themeMaterial)
    : legacyGlass
      ? "glass"
      : "solid";
  const palette = THEMES[family][mode] || THEMES.material[mode];
  const base = {
    ...palette,
    family,
    mode,
    material,
    requestedMode,
    isDark: mode === "dark",
    flowAdd: palette.info,
    flowReduce: palette.warning,
  };
  if (material !== "glass") return { ...base, glass: null };
  const glass = glassFor(
    family,
    mode,
    palette,
    normalizeGlassDegree(source.themeGlass),
  );
  // Secondary text has to hold over a blurred, unknown backdrop, so the glass
  // section spends its hierarchy budget on legibility. Cards inside a pane go
  // translucent so the blur reads through them.
  return {
    ...base,
    glass,
    mut: glass.muted,
    cardPane: withAlpha(palette.card, 0.55),
    paneEdge: glass.border,
    wash: glass.wash,
    // A lighter scrim keeps the blurred content visible; the pane tint carries
    // the separation instead of the darkness.
    overlay: glass.scrim,
  };
};

export const themeFamily = (id) =>
  THEME_FAMILIES.find((family) => family.id === id) || THEME_FAMILIES[0];

export const themeFamilyLabel = (id, lang = "ar") => {
  const family = themeFamily(resolveFamilyId(id) || id);
  return family.label[lang] || family.label.en || family.id;
};
