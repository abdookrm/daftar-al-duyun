import React, { useContext } from "react";
import {
  I18nManager,
  Platform,
  StyleSheet,
  Text as RNText,
} from "react-native";

I18nManager.allowRTL(true);

export const nativeRTL = Platform.OS !== "web" && I18nManager.isRTL;
export const DirContext = React.createContext("rtl");
export const FontScaleContext = React.createContext(1);

export const G = "#15803d";
export const R = "#dc2626";

const LIGHT = {
  bg: "#f5f6f8",
  card: "#fff",
  input: "#fff",
  bd: "#e3e6eb",
  tx: "#1c2430",
  mut: "#6b7686",
  mutBtn: "#6b7686",
  soft: "#eef1f5",
  pri: "#1e4fa3",
  posSoft: "#e9f7ee",
  negSoft: "#fdecec",
  overlay: "#0008",
};

const DARK = {
  bg: "#0b1220",
  card: "#151f32",
  input: "#101a2b",
  bd: "#2a3850",
  tx: "#e8eef7",
  mut: "#a9b7ca",
  mutBtn: "#334155",
  soft: "#1d2a40",
  pri: "#4f8ef7",
  posSoft: "#12301f",
  negSoft: "#3a1518",
  overlay: "#000a",
};

export const C = { ...LIGHT };

export const applyTheme = (mode) => {
  Object.assign(C, mode === "dark" ? DARK : LIGHT);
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
    next.lineHeight =
      Math.round(Number(flat.lineHeight) * scale * 10) / 10;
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
          fontSize: Math.round(14 * fontScale * 10) / 10,
          textAlign: dir === "rtl" ? "right" : "left",
          writingDirection: dir,
        },
        style,
        scaled(style, fontScale),
      ]}
    />
  );
};
