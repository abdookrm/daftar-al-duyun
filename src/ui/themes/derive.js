import {
  blendColor,
  contrastRatio,
  ensureContrast,
  mixColor,
  readableTextColor,
} from "../contrast.js";
import { RADIUS } from "./scales.js";

const at = (surface, color, amount) => mixColor(surface, color, amount);

const BODY_TEXT = 10;
const MUTED_TEXT = 4.5;
const CONTROL_EDGE = 3;
const SURFACE_GAP = 1.06;
const SEPARATOR_GAP = 1.3;
const SEPARATOR_CEILING = 1.7;

/**
 * A family picks its own surfaces, but a card that matches the page is not a
 * surface — it is a coincidence. Nudge the fill away from the page until the
 * edge is measurable, and stop as soon as it is.
 */
const apart = (surface, against, inkColor, min) => {
  let out = surface;
  for (let step = 0.02; step <= 0.24; step += 0.02) {
    if (contrastRatio(out, against) >= min) break;
    out = mixColor(surface, inkColor, step);
  }
  return out;
};

/** A separator is quiet on purpose, but an invisible line is not a line. */
const separator = (base, inkColor, against, start, min, ceiling) => {
  let out = mixColor(base, inkColor, start);
  for (let step = start; step <= 0.34; step += 0.02) {
    const candidate = mixColor(base, inkColor, step);
    const ratio = contrastRatio(candidate, against);
    if (ratio >= min) return candidate;
    if (ratio >= ceiling) return out;
    out = candidate;
  }
  return out;
};

/**
 * Families declare character, never correctness: surfaces, ink, accent and the
 * semantic hues. Everything a rule can measure — text contrast, control edges,
 * tinted-surface text, muted text — is derived here so a new family cannot be
 * born inaccessible.
 */
export const buildPalette = (intent, mode) => {
  const dark = mode === "dark";
  const { bg, card, ink, accent } = intent;
  const success = intent.success;
  const warning = intent.warning;
  const danger = intent.danger;
  const info = intent.info;

  const surface = apart(card, bg, dark ? "#ffffff" : ink, SURFACE_GAP);
  const tx = ensureContrast(ink, [surface, bg], BODY_TEXT, dark);
  const cardAlt = at(surface, bg, dark ? 0.5 : 0.55);
  const input = dark ? at(bg, tx, 0.06) : surface;
  const elevated = dark ? at(surface, tx, 0.05) : surface;
  const soft = apart(at(bg, tx, dark ? 0.1 : 0.05), surface, tx, 1.03);
  const divider = separator(
    bg,
    tx,
    surface,
    dark ? 0.16 : 0.1,
    SEPARATOR_GAP,
    SEPARATOR_CEILING,
  );
  const bd = ensureContrast(
    at(bg, tx, dark ? 0.5 : 0.4),
    [surface, bg, input],
    CONTROL_EDGE,
    dark,
  );

  let pri = accent;
  let onPri = readableTextColor(pri);
  if (contrastRatio(pri, onPri) < 4.5) {
    pri = ensureContrast(pri, [onPri], 4.5, onPri !== "#ffffff");
    onPri = readableTextColor(pri);
  }

  const priSoft = at(surface, pri, dark ? 0.22 : 0.1);
  const posSoft = at(surface, success, dark ? 0.22 : 0.1);
  const negSoft = at(surface, danger, dark ? 0.22 : 0.1);
  const surfaces = [
    surface,
    bg,
    cardAlt,
    input,
    soft,
    priSoft,
    posSoft,
    negSoft,
  ];
  const mut = ensureContrast(at(ink, bg, 0.55), surfaces, MUTED_TEXT, dark);

  return {
    bg,
    card: surface,
    cardAlt,
    input,
    bd,
    divider,
    tx,
    mut,
    mutBtn: pri,
    soft,
    pri,
    onPri,
    priSoft,
    posSoft,
    negSoft,
    overlay: dark ? "#000000aa" : "#00000088",
    elevated,
    shadow: dark ? "#000000" : at(ink, "#000000", 0.6),
    radius: RADIUS.md,
    radiusSm: RADIUS.sm,
    radiusXs: RADIUS.xs,
    radiusLg: RADIUS.lg,
    li: info,
    ali: warning,
    success,
    warning,
    danger,
    info,
    chart: intent.chart,
    // Text on tinted surfaces: the tokens above are fills, these carry text.
    priText: ensureContrast(pri, [card, priSoft], MUTED_TEXT, dark),
    successText: ensureContrast(success, [card, posSoft], MUTED_TEXT, dark),
    warningText: ensureContrast(warning, [card, soft], MUTED_TEXT, dark),
    dangerText: ensureContrast(danger, [card, negSoft], MUTED_TEXT, dark),
    infoText: ensureContrast(info, [card, priSoft], MUTED_TEXT, dark),
    elev: {
      raised: {
        shadowColor: dark ? "#000000" : at(ink, "#000000", 0.7),
        shadowOpacity: dark ? 0.3 : 0.05,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      },
      sheet: {
        shadowColor: dark ? "#000000" : at(ink, "#000000", 0.7),
        shadowOpacity: dark ? 0.45 : 0.12,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      },
    },
    // Kept so older call sites keep a defined value while they move to elev.
    shadowTint: blendColor(at(ink, "#000000", 0.7), bg),
  };
};
