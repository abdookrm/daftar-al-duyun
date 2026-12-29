import { useContext } from "react";
import { Platform, TouchableOpacity as T, View } from "react-native";
import { C, DirContext, Text, TYPE, rowDirectionOf, withAlpha } from "./theme";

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
  const rowDirection = rowDirectionOf(dir);
  const large = size === "lg";
  const paddingY = large ? 10 : compact ? 8 : 8;
  const paddingX = large ? 16 : dense ? 4 : compact ? 8 : 12;
  const fontSize = large ? TYPE.sub : compact ? TYPE.caption : TYPE.body;
  return (
    <View
      style={[
        {
          flexDirection: rowDirection,
          padding: 4,
          gap: 4,
          borderRadius: C.radiusSm,
          borderWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.soft,
        },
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
              borderRadius: C.radiusXs,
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
                  : C.divider
                : "transparent",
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
                    paddingHorizontal: 4,
                    borderRadius: 8,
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
