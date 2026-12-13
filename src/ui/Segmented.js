import React, { useContext } from "react";
import { Platform, TouchableOpacity as T, View } from "react-native";
import { C, DirContext, Text, nativeRTL, withAlpha } from "./theme";

export const Segmented = ({
  items,
  value,
  onChange,
  style,
  compact = false,
  size = "md",
  disabled = false,
  countFormat = "dot",
  fit = false,
  dense = false,
  accent = false,
}) => {
  const dir = useContext(DirContext);
  const rowDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  const large = size === "lg";
  const paddingY = large ? 10 : compact ? 7 : 9;
  const paddingX = large ? 14 : dense ? 4 : compact ? 9 : 11;
  const fontSize = large ? 14 : dense ? 10 : compact ? 11 : 13;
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
        C.frosted
          ? {
              ...(Platform.OS === "web"
                ? {
                    backdropFilter: "blur(18px) saturate(140%)",
                    WebkitBackdropFilter: "blur(18px) saturate(140%)",
                  }
                : null),
              borderColor: C.glassBorder,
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
            accessibilityLabel={item.accessibilityLabel || label}
            accessibilityState={{ selected: active, disabled }}
            style={{
              ...(fit ? { flexGrow: 0, flexShrink: 0 } : { flex: 1 }),
              minWidth: 0,
              minHeight: large ? 40 : 0,
              paddingVertical: paddingY,
              paddingHorizontal: paddingX,
              borderRadius: 999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: active
                ? accent
                  ? C.pri
                  : C.elevated
                : "transparent",
              borderWidth: active ? 1 : 0,
              borderColor: active
                ? accent
                  ? C.pri
                  : C.glassBorder
                : "transparent",
              ...(active && C.frosted
                ? {
                    ...(Platform.OS === "web"
                      ? {
                          backdropFilter: "blur(14px)",
                          WebkitBackdropFilter: "blur(14px)",
                        }
                      : null),
                    shadowColor: C.shadow,
                    shadowOpacity: C.isDark ? 0.4 : 0.14,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                    elevation: 3,
                  }
                : null),
            }}
          >
            <View
              style={{
                flexDirection: rowDirection,
                alignItems: "center",
                justifyContent: "center",
                gap: countFormat === "badge" ? 4 : 0,
              }}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={large ? 0.86 : 0.72}
                style={{
                  color: active ? (accent ? C.onPri : C.pri) : C.mut,
                  fontWeight: active ? "800" : "600",
                  fontSize,
                  lineHeight: fontSize + 4,
                  textAlign: "center",
                }}
              >
                {label}
                {count !== undefined && countFormat !== "badge"
                  ? countFormat === "paren"
                    ? ` (${count})`
                    : ` · ${count}`
                  : ""}
              </Text>
              {count !== undefined && countFormat === "badge" ? (
                <View
                  style={{
                    minWidth: 18,
                    height: 18,
                    paddingHorizontal: 5,
                    borderRadius: 9,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: active
                      ? withAlpha(accent ? C.onPri : C.pri, 0.18)
                      : C.soft,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      color: active ? (accent ? C.onPri : C.pri) : C.mut,
                      fontSize: Math.max(8, fontSize - 2),
                      lineHeight: Math.max(10, fontSize + 2),
                      fontWeight: "800",
                      textAlign: "center",
                    }}
                  >
                    {count}
                  </Text>
                </View>
              ) : null}
            </View>
          </T>
        );
      })}
    </View>
  );
};
