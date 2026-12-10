import React from "react";
import { StyleSheet } from "react-native";
import { BlurView } from "expo-blur";
import { C } from "./theme";

export const BlurBackdrop = ({ intensity = 42 }) => {
  if (!C.frosted) return null;
  return (
    <BlurView
      pointerEvents="none"
      intensity={intensity}
      tint={C.isDark ? "dark" : "light"}
      experimentalBlurMethod="dimezisBlurView"
      style={StyleSheet.absoluteFill}
    />
  );
};
