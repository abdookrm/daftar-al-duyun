import React, { useContext } from "react";
import {
  I18nManager,
  Platform,
  StyleSheet,
  Text as RNText,
} from "react-native";
import { resolveTheme } from "./themes.js";

I18nManager.allowRTL(true);

export const nativeRTL = Platform.OS !== "web" && I18nManager.isRTL;
export const DirContext = React.createContext("rtl");
export const FontScaleContext = React.createContext(1);

export const C = { ...resolveTheme({ theme: "light", themeStyle: "material" }) };
export let G = C.success;
export let R = C.danger;

export const applyTheme = (settings = {}, systemMode = "light") => {
  const next = resolveTheme(settings, systemMode);
  Object.assign(C, next);
  G = next.success;
  R = next.danger;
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
