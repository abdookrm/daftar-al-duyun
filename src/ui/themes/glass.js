import { contrastRatio, mixColor, withAlpha } from "../contrast.js";

/**
 * The glass section is a degree, not a switch. Each degree trades tint for
 * blur: the more transparent the pane, the harder the backdrop is blurred and
 * the more saturated it is, so the pane still reads as a surface rather than a
 * hole. Tint never drops below 0.72 — past that, secondary text cannot be
 * rescued by any tone that still looks secondary.
 */
const DEGREES = {
  1: { alpha: 0.94, blur: 8, saturate: 118 },
  2: { alpha: 0.9, blur: 14, saturate: 128 },
  3: { alpha: 0.86, blur: 20, saturate: 138 },
  4: { alpha: 0.8, blur: 27, saturate: 150 },
  5: { alpha: 0.72, blur: 36, saturate: 165 },
};

export const GLASS_DEGREES = Object.keys(DEGREES).map(Number);
export const DEFAULT_GLASS_DEGREE = 3;
export const GLASS_TEXT_MIN = 4.5;

export const normalizeGlassDegree = (value) => {
  const degree = Math.round(Number(value));
  return DEGREES[degree] ? degree : DEFAULT_GLASS_DEGREE;
};

export const glassSpec = (degree) => DEGREES[normalizeGlassDegree(degree)];

/** A translucent pane is legible against its extremes, not its average. */
export const glassExtremes = (tint, alpha) => [
  mixColor("#000000", tint, alpha),
  mixColor("#ffffff", tint, alpha),
];

export const glassWorstContrast = (tint, alpha, text) =>
  Math.min(
    ...glassExtremes(tint, alpha).map((surface) =>
      contrastRatio(text, surface),
    ),
  );

/**
 * Secondary text pays for transparency: the thinner the pane, the closer its
 * muted tone has to sit to the body tone. The loop stops at the first tone
 * that clears the floor against both extremes.
 */
export const glassMuted = (muted, body, tint, alpha) => {
  let tone = muted;
  for (let step = 0; step <= 1.0001; step += 0.05) {
    tone = mixColor(muted, body, Math.min(step, 1));
    if (glassWorstContrast(tint, alpha, tone) >= GLASS_TEXT_MIN) break;
  }
  return tone;
};

export const buildGlass = ({
  tint,
  muted,
  body,
  dark,
  degree,
  accent,
  second,
}) => {
  const spec = glassSpec(degree);
  const white = dark ? "rgba(255, 255, 255, 0.14)" : "rgba(255, 255, 255, 0.6)";
  const shade = dark ? "rgba(0, 0, 0, 0.5)" : "rgba(15, 23, 32, 0.1)";
  return {
    degree: normalizeGlassDegree(degree),
    alpha: spec.alpha,
    blur: spec.blur,
    saturate: spec.saturate,
    tint,
    tintAlpha: spec.alpha,
    border: white,
    shade,
    specular: dark ? "rgba(255, 255, 255, 0.08)" : "rgba(255, 255, 255, 0.5)",
    muted: glassMuted(muted, body, tint, spec.alpha),
    body,
    scrim: dark ? "rgba(0, 0, 0, 0.42)" : "rgba(12, 20, 30, 0.26)",
    // Ambient light behind the content. Blur needs variation to smear, and a
    // flat page gives it none, so the glass section paints two very faint
    // family-tinted pools instead of shipping wallpaper assets.
    // Measured ceilings: 0.26 in light and 0.30 in dark are where muted text
    // on `ink` still clears 5:1. Above that the wash eats the hierarchy.
    wash: {
      a: withAlpha(accent, dark ? 0.3 : 0.26),
      b: withAlpha(second, dark ? 0.24 : 0.21),
    },
  };
};
