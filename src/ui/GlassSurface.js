import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { C, withAlpha } from "./theme";

/**
 * The glass pane. It is only ever placed on floating layers — sheets, bars,
 * the action button — because a pane over scrolling content blurs on every
 * frame and lets the backdrop decide whether its text is readable.
 *
 * Web and Electron get a real `backdrop-filter`. Native gets `expo-blur`,
 * which blurs through RenderEffect on Android 12+ and falls back to the flat
 * tint everywhere else; the tint floor is what keeps text legible there.
 */
// One hairline of light on the top edge. This is what the eye reads as
// "glass" long before transparency becomes visible.
const Rim = ({ tone }) => (
  <View
    pointerEvents="none"
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: StyleSheet.hairlineWidth,
      backgroundColor: tone,
    }}
  />
);

export const GlassSurface = ({ children, style, intensity = 1, ...rest }) => {
  const glass = C.glass;
  if (!glass) {
    // The solid section answers with an opaque card so call sites never need
    // to know which section is active.
    return (
      <View {...rest} style={[{ backgroundColor: C.card }, style]}>
        {children}
      </View>
    );
  }

  const blur = Math.round(glass.blur * intensity);
  const fill = withAlpha(glass.tint, glass.tintAlpha);

  if (Platform.OS === "web") {
    return (
      <View
        {...rest}
        style={[
          {
            backgroundColor: fill,
            backdropFilter: `blur(${blur}px) saturate(${glass.saturate}%)`,
            WebkitBackdropFilter: `blur(${blur}px) saturate(${glass.saturate}%)`,
          },
          style,
        ]}
      >
        <Rim tone={glass.specular} />
        {children}
      </View>
    );
  }

  return (
    <BlurView
      {...rest}
      intensity={Math.min(100, Math.round((blur / 40) * 100))}
      tint={C.isDark ? "dark" : "light"}
      blurMethod="dimezisBlurViewSdk31Plus"
      style={[{ backgroundColor: fill }, style]}
    >
      <Rim tone={glass.specular} />
      {children}
    </BlurView>
  );
};
