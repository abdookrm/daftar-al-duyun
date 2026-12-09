import React, { useContext } from "react";
import { TouchableOpacity as T, View } from "react-native";
import { C, DirContext, Text, nativeRTL } from "./theme";

export const Segmented = ({
  items,
  value,
  onChange,
  style,
  compact = false,
  disabled = false,
}) => {
  const dir = useContext(DirContext);
  const rowDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  return (
    <View
      style={[
        {
          flexDirection: rowDirection,
          padding: 4,
          gap: 4,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.soft,
        },
        C.glass
          ? {
              shadowColor: C.shadow,
              shadowOpacity: C.isDark ? 0.35 : 0.12,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 6 },
              elevation: 4,
            }
          : null,
        style,
      ]}
    >
      {items.map((item) => {
        const key = typeof item === "string" ? item : item.key;
        const label = typeof item === "string" ? item : item.label;
        const count = typeof item === "object" ? item.count : undefined;
        const active = key === value;
        return (
          <T
            key={key}
            disabled={disabled}
            onPress={() => onChange?.(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active, disabled }}
            style={{
              flex: 1,
              minWidth: 0,
              paddingVertical: compact ? 6 : 8,
              paddingHorizontal: compact ? 8 : 10,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active ? C.elevated : "transparent",
              borderWidth: active ? 1 : 0,
              borderColor: active ? C.glassBorder : "transparent",
              ...(active && C.glass
                ? {
                    shadowColor: C.shadow,
                    shadowOpacity: C.isDark ? 0.4 : 0.14,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 3,
                  }
                : null),
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              style={{
                color: active ? C.pri : C.mut,
                fontWeight: active ? "800" : "600",
                fontSize: compact ? 11 : 12,
                textAlign: "center",
              }}
            >
              {label}
              {count !== undefined ? ` · ${count}` : ""}
            </Text>
          </T>
        );
      })}
    </View>
  );
};
