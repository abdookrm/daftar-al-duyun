import material from "./material.js";
import paper from "./paper.js";
import sand from "./sand.js";
import emerald from "./emerald.js";
import slate from "./slate.js";
import ink from "./ink.js";
import windows from "./windows.js";
import highContrast from "./high-contrast.js";

/** Same order as THEME_FAMILIES, so the picker and the resolver cannot drift. */
export const THEMES = {
  material,
  paper,
  sand,
  emerald,
  slate,
  ink,
  windows,
  contrast: highContrast,
};

/**
 * Families retired with the 1.4.17 contract. Saved settings still carry their
 * ids, so they resolve to the closest surviving character rather than to an
 * unrelated default.
 */
export const THEME_ALIASES = {
  android: "material",
  ios: "material",
  transparent: "material",
  vibrant: "emerald",
  glass: "slate",
};

export const resolveFamilyId = (value) =>
  THEMES[value] ? value : THEME_ALIASES[value] || null;
