import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { C } from "./theme";

export const glassBackdropStyle = ({
  blur = 20,
  saturation = 145,
  glassBlur = blur + 10,
  glassSaturation = saturation + 35,
} = {}) =>
  C.frosted && Platform.OS === "web"
    ? {
        backdropFilter: `blur(${C.family === "glass" ? glassBlur : blur}px) saturate(${C.family === "glass" ? glassSaturation : saturation}%)`,
        WebkitBackdropFilter: `blur(${C.family === "glass" ? glassBlur : blur}px) saturate(${C.family === "glass" ? glassSaturation : saturation}%)`,
      }
    : null;

export const glassStyle = ({
  blur = 20,
  saturation = 145,
  shadowRadius = 22,
  shadowOffset = 10,
  elevation = 6,
} = {}) =>
  C.frosted
    ? {
        ...glassBackdropStyle({ blur, saturation }),
        borderWidth: 1,
        borderColor: C.glassBorder,
        shadowColor: C.shadow,
        shadowOpacity: C.isDark ? 0.42 : 0.16,
        shadowRadius,
        shadowOffset: { width: 0, height: shadowOffset },
        elevation,
      }
    : null;

export const GlassBlur = ({ intensity = 16 }) =>
  C.frosted && Platform.OS !== "web" ? (
    <BlurView
      pointerEvents="none"
      intensity={intensity}
      tint={C.isDark ? "dark" : "light"}
      experimentalBlurMethod="dimezisBlurView"
      style={StyleSheet.absoluteFill}
    />
  ) : null;

export const GlassSheen = ({ variant = "card", showSheen = true }) => {
  const reactId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!C.frosted || !showSheen) return null;
  const button = variant === "button";
  const gradientId = `glass-${button ? "button-" : ""}sheen-${reactId}`;
  return (
    <>
      <Svg
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
      >
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop
              offset="0"
              stopColor="#ffffff"
              stopOpacity={
                C.isDark ? (button ? 0.18 : 0.16) : button ? 0.32 : 0.34
              }
            />
            <Stop
              offset={button ? 0.5 : 0.42}
              stopColor="#ffffff"
              stopOpacity={C.isDark ? 0.03 : button ? 0.08 : 0.08}
            />
            <Stop
              offset="1"
              stopColor={C.isDark ? "#000000" : "#ffffff"}
              stopOpacity={
                C.isDark ? (button ? 0.14 : 0.16) : button ? 0.04 : 0.05
              }
            />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: button ? 14 : 18,
          right: button ? 14 : 18,
          height: 1,
          backgroundColor: C.isDark
            ? `rgba(255,255,255,${button ? 0.34 : 0.38})`
            : `rgba(255,255,255,${button ? 0.9 : 0.95})`,
        }}
      />
      {!button && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 1,
            left: 24,
            width: "38%",
            height: 18,
            borderRadius: 18,
            backgroundColor: C.isDark
              ? "rgba(125,211,252,0.08)"
              : "rgba(255,255,255,0.28)",
          }}
        />
      )}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: button ? 10 : 14,
          right: button ? 10 : 14,
          bottom: 0,
          height: 1,
          backgroundColor: C.isDark
            ? `rgba(255,255,255,${button ? 0.07 : 0.08})`
            : `rgba(15,23,42,${button ? 0.05 : 0.06})`,
        }}
      />
    </>
  );
};
