import React, { useEffect, useState } from "react";
import { Platform, TouchableOpacity as T, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { C, G, Text } from "./theme";

const writeClipboard = async (value) => {
  const text = String(value || "");
  try {
    if (Platform.OS !== "web" || !globalThis.navigator?.clipboard?.writeText) {
      await Clipboard.setStringAsync(text);
      return true;
    }
  } catch (error) {}
  try {
    await globalThis.navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    return false;
  }
};

export const CopyCode = ({
  value,
  t,
  label,
  hint,
  onCopied,
  style,
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    const ok = await writeClipboard(value);
    if (!ok) return;
    setCopied(true);
    onCopied?.(value);
  };
  return (
    <View style={style}>
      {!!label && (
        <Text
          style={{
            color: C.mut,
            fontSize: 11,
            fontWeight: "700",
            marginBottom: 4,
          }}
        >
          {label}
        </Text>
      )}
      <T
        onPress={copy}
        accessibilityRole="button"
        accessibilityLabel={t("نسخ النص")}
        style={{
          borderWidth: 1.5,
          borderColor: copied ? G : C.pri,
          backgroundColor: copied ? C.soft : C.bg,
          borderRadius: C.radiusSm,
          paddingVertical: compact ? 8 : 10,
          paddingHorizontal: 10,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            selectable
            numberOfLines={compact ? 2 : 4}
            style={{
              color: C.tx,
              fontSize: compact ? 10 : 11,
              lineHeight: compact ? 15 : 17,
              fontFamily: Platform.select({
                ios: "Menlo",
                android: "monospace",
                default: "monospace",
              }),
              textAlign: "left",
              writingDirection: "ltr",
            }}
          >
            {value}
          </Text>
        </View>
        <View
          style={{
            minWidth: 54,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              color: copied ? G : C.pri,
              fontWeight: "800",
              fontSize: 11,
            }}
          >
            {copied ? t("تم النسخ") : t("نسخ")}
          </Text>
          <Text style={{ color: copied ? G : C.pri, fontSize: 14 }}>
            {copied ? "✓" : "⧉"}
          </Text>
        </View>
      </T>
      {!!hint && (
        <Text style={{ color: C.mut, fontSize: 10, marginTop: 4 }}>{hint}</Text>
      )}
    </View>
  );
};
