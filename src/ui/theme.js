import React, { useContext } from "react";
import {
  I18nManager,
  Platform,
  StyleSheet,
  Text as RNText,
} from "react-native";
import { DENSITY, RADIUS, SPACE, TYPE } from "./themes/scales.js";
import { resolveTheme } from "./themes.js";
import {
  alignEndFor,
  alignStartFor,
  inputTextAlignFor,
  rowDirectionFor,
  textAlignFor,
} from "./direction.js";

I18nManager.allowRTL(true);

export const nativeRTL = Platform.OS !== "web" && I18nManager.isRTL;
export const DirContext = React.createContext("rtl");
export const FontScaleContext = React.createContext(1);

export const rowDirectionOf = (dir) => rowDirectionFor(dir, nativeRTL);
export const textAlignOf = (dir) => textAlignFor(dir, nativeRTL, Platform.OS);
export const inputTextAlign = (dir) => inputTextAlignFor(dir);
export const alignStartOf = (dir) => alignStartFor(dir, nativeRTL);
export const alignEndOf = (dir) => alignEndFor(dir, nativeRTL);
// Opposite edge of the reading start, e.g. the amount column inside a name row.
export const textAlignEndOf = (dir) =>
  textAlignFor(dir === "rtl" ? "ltr" : "rtl", nativeRTL, Platform.OS);
export const rowDirectionOfLang = (rtl) =>
  rowDirectionFor(rtl ? "rtl" : "ltr", nativeRTL);
export const alignStartOfLang = (rtl) =>
  alignStartFor(rtl ? "rtl" : "ltr", nativeRTL);
export const alignEndOfLang = (rtl) =>
  alignEndFor(rtl ? "rtl" : "ltr", nativeRTL);
export const textAlignOfLang = (rtl) =>
  textAlignFor(rtl ? "rtl" : "ltr", nativeRTL, Platform.OS);
export const textAlignEndOfLang = (rtl) =>
  textAlignFor(rtl ? "ltr" : "rtl", nativeRTL, Platform.OS);

const parseAlphaColor = (color) => {
  if (typeof color !== "string") return null;
  const value = color.trim();
  if (value === "transparent") return [0, 0, 0, 0];
  if (value.startsWith("#")) {
    const hex = value.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
        1,
      ];
    }
    if (hex.length === 6 || hex.length === 8) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
      ];
    }
  }
  const match = value.match(/^rgba?\(([^)]+)\)$/);
  if (!match) return null;
  const parts = match[1]
    .split(/[,\s/]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 3) return null;
  return [
    Number(parts[0]),
    Number(parts[1]),
    Number(parts[2]),
    parts[3] === undefined ? 1 : Number(parts[3]),
  ];
};

export const withAlpha = (color, alpha = 1) => {
  const parsed = parseAlphaColor(color);
  if (!parsed) return color;
  const [r, g, b, baseAlpha] = parsed;
  const nextAlpha = Math.max(0, Math.min(1, alpha * baseAlpha));
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${Number(nextAlpha.toFixed(3))})`;
};

export const C = {
  ...resolveTheme({ theme: "light", themeStyle: "material" }),
};
export { DENSITY, RADIUS, SPACE, TYPE };

export let G = C.successText;
export let R = C.dangerText;

const DATA_COLOR_ORDER = [0, 5, 1, 3, 2, 4];

export const dataColor = (index = 0) => {
  const palette = Array.isArray(C.chart) && C.chart.length ? C.chart : [C.pri];
  const position =
    DATA_COLOR_ORDER[index % DATA_COLOR_ORDER.length] % palette.length;
  return palette[position] || C.pri;
};

export const applyTheme = (settings = {}, systemMode = "light") => {
  const next = resolveTheme(settings, systemMode);
  Object.assign(C, next);
  G = next.successText;
  R = next.dangerText;
  return next;
};

const scaled = (style, scale) => {
  if (!scale || scale === 1) return null;
  const flat = StyleSheet.flatten(style) || {};
  const next = {};
  if (Number.isFinite(Number(flat.fontSize)))
    next.fontSize = Math.max(
      8,
      Math.round(Number(flat.fontSize) * scale * 10) / 10,
    );
  if (Number.isFinite(Number(flat.lineHeight)))
    next.lineHeight = Math.round(Number(flat.lineHeight) * scale * 10) / 10;
  return Object.keys(next).length ? next : null;
};

export const Text = ({ style, ...props }) => {
  const dir = useContext(DirContext);
  const fontScale = useContext(FontScaleContext);
  return (
    <RNText
      {...props}
      style={[
        {
          color: C.tx,
          fontSize: Math.round(TYPE.body * fontScale * 10) / 10,
          textAlign: textAlignOf(dir),
          writingDirection: dir,
        },
        style,
        scaled(style, fontScale),
      ]}
    />
  );
};
