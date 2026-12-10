import React from "react";
import { Platform, TouchableOpacity, View } from "react-native";
import { C, Text } from "./theme";
import { THEME_FAMILIES, resolveTheme } from "./themes.js";

const glassStyle = () =>
  C.frosted && Platform.OS === "web"
    ? {
        backdropFilter: "blur(18px) saturate(145%)",
        WebkitBackdropFilter: "blur(18px) saturate(145%)",
      }
    : null;

export const ThemePicker = ({ value, mode, lang = "ar", onChange }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
    {THEME_FAMILIES.map((family) => {
      const selected = value === family.id;
      const preview = resolveTheme({ theme: mode, themeStyle: family.id }, mode);
      const label = family.label[lang === "en" ? "en" : "ar"];
      const description =
        family.description[lang === "en" ? "en" : "ar"];
      return (
        <TouchableOpacity
          key={family.id}
          onPress={() => onChange(family.id)}
          accessibilityRole="button"
          accessibilityState={{ selected }}
          style={[
            {
              flexGrow: 1,
              flexBasis: "47%",
              minWidth: 140,
              maxWidth: 260,
              borderWidth: 2,
              borderColor: selected ? C.pri : C.bd,
              borderRadius: C.radius,
              padding: 10,
              backgroundColor: C.card,
            },
            glassStyle(),
          ]}
        >
          <View style={{ flexDirection: "row", gap: 5, marginBottom: 8 }}>
            {[preview.bg, preview.pri, preview.li, preview.ali].map(
              (color, index) => (
                <View
                  key={index}
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    backgroundColor: color,
                    borderWidth: 1,
                    borderColor: preview.bd,
                  }}
                />
              ),
            )}
          </View>
          <Text
            style={{
              fontWeight: "700",
              color: selected ? C.pri : C.tx,
            }}
          >
            {label}
            {selected ? "  ✓" : ""}
          </Text>
          <Text
            style={{
              fontSize: 10,
              lineHeight: 14,
              color: C.mut,
              marginTop: 2,
            }}
          >
            {description}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);
