import React from "react";
import { TouchableOpacity, useWindowDimensions, View } from "react-native";
import { glassBackdropStyle } from "./GlassSurface";
import { Icon } from "./Icon";
import { C, Text } from "./theme";
import { THEME_FAMILIES, resolveTheme } from "./themes.js";

const glassStyle = () =>
  glassBackdropStyle({
    blur: 18,
    saturation: 145,
    glassBlur: 26,
    glassSaturation: 170,
  });

const ThemePreview = ({ preview }) => (
  <View
    style={{
      width: 44,
      height: 44,
      borderRadius: 12,
      padding: 4,
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 3,
      backgroundColor: preview.bg,
      borderWidth: 1,
      borderColor: preview.bd,
    }}
  >
    {[preview.pri, preview.li, preview.ali, preview.card].map(
      (color, index) => (
        <View
          key={index}
          style={{
            width: 15,
            height: 15,
            borderRadius: 4,
            backgroundColor: color,
            borderWidth: 1,
            borderColor: preview.bd,
          }}
        />
      ),
    )}
  </View>
);

export const ThemePicker = ({ value, mode, lang = "ar", onChange }) => {
  const { width } = useWindowDimensions();
  const columns = width >= 560 ? 3 : 2;
  const cardWidth = columns === 3 ? "31.5%" : "48.5%";
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginTop: 8,
      }}
    >
      {THEME_FAMILIES.map((family) => {
        const selected = value === family.id;
        const preview = resolveTheme(
          { theme: mode, themeStyle: family.id },
          mode,
        );
        const label = family.label[lang === "en" ? "en" : "ar"];
        const description = family.description[lang === "en" ? "en" : "ar"];
        return (
          <TouchableOpacity
            key={family.id}
            onPress={() => onChange(family.id)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[
              {
                width: cardWidth,
                minHeight: 140,
                flexGrow: 0,
                flexShrink: 0,
                borderWidth: 2,
                borderColor: selected ? C.pri : C.bd,
                borderRadius: C.radius,
                padding: 10,
                backgroundColor: C.card,
                justifyContent: "space-between",
              },
              glassStyle(),
            ]}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 6,
              }}
            >
              <ThemePreview preview={preview} />
              {selected ? (
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: C.pri,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="check" size={13} color={C.onPri || "#fff"} />
                </View>
              ) : null}
            </View>
            <View style={{ marginTop: 8 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontWeight: "700",
                  fontSize: 13,
                  color: selected ? C.pri : C.tx,
                }}
              >
                {label}
              </Text>
              <Text
                numberOfLines={2}
                style={{
                  fontSize: 10,
                  lineHeight: 14,
                  color: C.mut,
                  marginTop: 2,
                  minHeight: 28,
                }}
              >
                {description}
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};
