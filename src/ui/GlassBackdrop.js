import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { C } from "./theme";

export const GlassBackdrop = () => {
  if (!C.frosted) return null;
  const dark = C.isDark;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="glass-base" x1="0" y1="0" x2="0" y2="1">
            <Stop
              offset="0"
              stopColor={dark ? "#071426" : "#dbeafe"}
              stopOpacity="1"
            />
            <Stop
              offset="0.55"
              stopColor={dark ? "#050b16" : "#eef2ff"}
              stopOpacity="1"
            />
            <Stop
              offset="1"
              stopColor={dark ? "#02060c" : "#f8fafc"}
              stopOpacity="1"
            />
          </LinearGradient>
          <LinearGradient id="glass-aurora" x1="0" y1="0" x2="1" y2="1">
            <Stop
              offset="0"
              stopColor={dark ? "#38bdf8" : "#93c5fd"}
              stopOpacity={dark ? "0.22" : "0.38"}
            />
            <Stop
              offset="0.5"
              stopColor={dark ? "#2dd4bf" : "#c4b5fd"}
              stopOpacity={dark ? "0.12" : "0.24"}
            />
            <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </LinearGradient>
          <LinearGradient id="glass-warm" x1="1" y1="0" x2="0" y2="1">
            <Stop
              offset="0"
              stopColor={dark ? "#a78bfa" : "#f0abfc"}
              stopOpacity={dark ? "0.16" : "0.26"}
            />
            <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#glass-base)" />
        <Ellipse
          cx="82%"
          cy="8%"
          rx="58%"
          ry="30%"
          fill="url(#glass-aurora)"
        />
        <Ellipse
          cx="12%"
          cy="48%"
          rx="46%"
          ry="28%"
          fill="url(#glass-warm)"
        />
        <Ellipse
          cx="58%"
          cy="92%"
          rx="62%"
          ry="26%"
          fill="url(#glass-aurora)"
          opacity="0.55"
        />
      </Svg>
    </View>
  );
};
