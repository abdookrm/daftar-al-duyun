import { StyleSheet, View } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { C } from "./theme";

/**
 * Two faint pools of family accent behind the content.
 *
 * Glass needs something to smear: over a flat page a blurred pane is
 * indistinguishable from an opaque one. This is deliberately not wallpaper —
 * no images, no assets, no user choice — just a bounded gradient derived from
 * the palette, so the worst case stays computable and `test-a11y` can still
 * prove contrast over it.
 */
export const AmbientWash = () => {
  const wash = C.wash;
  if (!wash) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient
            id="washA"
            cx="78"
            cy="6"
            r="62"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={wash.a} stopOpacity={1} />
            <Stop offset="1" stopColor={wash.a} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient
            id="washB"
            cx="12"
            cy="94"
            r="58"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={wash.b} stopOpacity={1} />
            <Stop offset="1" stopColor={wash.b} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#washA)" />
        <Rect x="0" y="0" width="100" height="100" fill="url(#washB)" />
      </Svg>
    </View>
  );
};
