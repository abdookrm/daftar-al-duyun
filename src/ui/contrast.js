export const DARK_TEXT = "#04121f";
export const LIGHT_TEXT = "#ffffff";

export const parseColor = (value) => {
  const text = String(value || "").trim();
  if (!text) return null;
  if (text.startsWith("#")) {
    let hex = text.slice(1);
    if (hex.length === 3)
      hex = hex
        .split("")
        .map((part) => part + part)
        .join("");
    if (hex.length === 6) hex += "ff";
    if (hex.length !== 8) return null;
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
      parseInt(hex.slice(6, 8), 16) / 255,
    ];
  }
  const match = text.match(/^rgba?\(([^)]+)\)$/i);
  if (!match) return null;
  const parts = match[1].split(",").map((part) => Number(part.trim()));
  if (parts.length < 3 || parts.some((part) => !Number.isFinite(part)))
    return null;
  return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
};

export const withAlpha = (color, alpha = 1) => {
  const parsed = parseColor(color);
  if (!parsed) return color;
  const [red, green, blue, base] = parsed;
  const next = Math.max(0, Math.min(1, alpha * base));
  return `rgba(${Math.round(red)}, ${Math.round(green)}, ${Math.round(blue)}, ${Number(next.toFixed(3))})`;
};

export const blendColor = (foreground, background) => {
  const top = parseColor(foreground);
  const bottom = parseColor(background);
  if (!top || !bottom) return null;
  const alpha = top[3];
  return [
    top[0] * alpha + bottom[0] * (1 - alpha),
    top[1] * alpha + bottom[1] * (1 - alpha),
    top[2] * alpha + bottom[2] * (1 - alpha),
    1,
  ];
};

const luminance = (color) => {
  const [red, green, blue] = color.slice(0, 3).map((part) => {
    const value = part / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

export const contrastRatio = (left, right) => {
  const first = parseColor(left) || left;
  const second = parseColor(right) || right;
  if (!first || !second) return 0;
  const light = Math.max(luminance(first), luminance(second));
  const dark = Math.min(luminance(first), luminance(second));
  return (light + 0.05) / (dark + 0.05);
};

export const readableTextColor = (background) => {
  const color = parseColor(background);
  if (!color) return LIGHT_TEXT;
  return contrastRatio(color, LIGHT_TEXT) >= contrastRatio(color, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT;
};

const toHex = (color) =>
  `#${color
    .slice(0, 3)
    .map((part) =>
      Math.max(0, Math.min(255, Math.round(part)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

export const mixColor = (from, to, amount) => {
  const base = parseColor(from);
  const target = parseColor(to);
  if (!base || !target) return from;
  return toHex([
    base[0] + (target[0] - base[0]) * amount,
    base[1] + (target[1] - base[1]) * amount,
    base[2] + (target[2] - base[2]) * amount,
  ]);
};

/**
 * Keep a hue but push it away from every surface it is drawn on until it reads
 * at `min`. Semantic tokens are tuned as fills (a fill carries white); text
 * needs to carry itself, so text variants are derived from the same hue.
 */
export const ensureContrast = (
  color,
  surfaces,
  min = 4.5,
  dark = false,
  target = dark ? LIGHT_TEXT : DARK_TEXT,
) => {
  const against = surfaces.filter(Boolean);
  if (!against.length) return color;
  const worst = (candidate) =>
    Math.min(...against.map((surface) => contrastRatio(candidate, surface)));
  if (worst(color) >= min) return color;
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixColor(color, target, step / 20);
    if (worst(candidate) >= min) return candidate;
  }
  return target;
};
