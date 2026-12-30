import {
  DARK_TEXT,
  LIGHT_TEXT,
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
 * Floors are defaults, not laws. A family may raise them — a high-contrast
 * palette needs heavier lines and darker muted text than a calm one — but it
 * cannot lower them, so no family can be born inaccessible.
 */
const floorsFor = (intent, dark) => {
  const asked = intent.floors || {};
  return {
    body: Math.max(BODY_TEXT, asked.body ?? 0),
    muted: Math.max(MUTED_TEXT, asked.muted ?? 0),
    edge: Math.max(CONTROL_EDGE, asked.edge ?? 0),
    surfaceGap: Math.max(SURFACE_GAP, asked.surfaceGap ?? 0),
    separatorGap: Math.max(SEPARATOR_GAP, asked.separatorGap ?? 0),
    separatorCeiling: Math.max(SEPARATOR_CEILING, asked.separatorCeiling ?? 0),
    // Families that must stay strictly neutral push toward ink/paper rather
    // than toward the default slate, which carries a blue cast.
    textTarget: asked.textTarget || (dark ? LIGHT_TEXT : DARK_TEXT),
  };
};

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
  const floors = floorsFor(intent, dark);
  const { bg, card, ink, accent } = intent;
  const success = intent.success;
  const warning = intent.warning;
  const danger = intent.danger;
  const info = intent.info;

  const surface = apart(card, bg, dark ? "#ffffff" : ink, floors.surfaceGap);
  const tx = ensureContrast(ink, [surface, bg], floors.body, dark, floors.textTarget);
  const cardAlt = at(surface, bg, dark ? 0.5 : 0.55);
  const input = dark ? at(bg, tx, 0.06) : surface;
  const elevated = dark ? at(surface, tx, 0.05) : surface;
  const soft = apart(at(bg, tx, dark ? 0.1 : 0.05), surface, tx, 1.03);
  const divider = separator(
    bg,
    tx,
    surface,
    dark ? 0.16 : 0.1,
    floors.separatorGap,
    floors.separatorCeiling,
  );
  const bd = ensureContrast(
    at(bg, tx, dark ? 0.5 : 0.4),
    [surface, bg, input],
    floors.edge,
    dark,
    floors.textTarget,
  );

  let pri = accent;
  let onPri = readableTextColor(pri);
  if (contrastRatio(pri, onPri) < 4.5) {
    pri = ensureContrast(
      pri,
      [onPri],
      4.5,
      onPri !== "#ffffff",
      floors.textTarget,
    );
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
  const mut = ensureContrast(
    at(ink, bg, 0.55),
    surfaces,
    floors.muted,
    dark,
    floors.textTarget,
  );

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
    priText: ensureContrast(pri, [card, priSoft], floors.muted, dark, floors.textTarget),
    successText: ensureContrast(success, [card, posSoft], floors.muted, dark, floors.textTarget),
    warningText: ensureContrast(warning, [card, soft], floors.muted, dark, floors.textTarget),
    dangerText: ensureContrast(danger, [card, negSoft], floors.muted, dark, floors.textTarget),
    infoText: ensureContrast(info, [card, priSoft], floors.muted, dark, floors.textTarget),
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
    // Pane tokens: the solid section answers with opaque card and divider,
    // the glass section overrides both in `resolve.js`.
    cardPane: surface,
    paneEdge: divider,
    wash: null,
    // A divider is quiet by contract, not by a global constant: the family
    // that needs heavier rules declares a higher ceiling and owns it.
    dividerCeiling: floors.separatorCeiling,
  };
};
