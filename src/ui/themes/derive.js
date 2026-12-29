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

  const tx = ensureContrast(ink, [card, bg], BODY_TEXT, dark);
  const cardAlt = at(card, bg, dark ? 0.5 : 0.55);
  const input = dark ? at(bg, tx, 0.06) : card;
  const elevated = dark ? at(card, tx, 0.05) : card;
  const soft = at(bg, tx, dark ? 0.1 : 0.05);
  const divider = at(bg, tx, dark ? 0.16 : 0.1);
  const bd = ensureContrast(
    at(bg, tx, dark ? 0.5 : 0.4),
    [card, bg, input],
    CONTROL_EDGE,
    dark,
  );

  let pri = accent;
  let onPri = readableTextColor(pri);
  if (contrastRatio(pri, onPri) < 4.5) {
    pri = ensureContrast(pri, [onPri], 4.5, onPri !== "#ffffff");
    onPri = readableTextColor(pri);
  }

  const priSoft = at(card, pri, dark ? 0.22 : 0.1);
  const posSoft = at(card, success, dark ? 0.22 : 0.1);
  const negSoft = at(card, danger, dark ? 0.22 : 0.1);
  const surfaces = [card, bg, cardAlt, input, soft, priSoft, posSoft, negSoft];
  const mut = ensureContrast(at(ink, bg, 0.55), surfaces, MUTED_TEXT, dark);

  return {
    bg,
    card,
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
