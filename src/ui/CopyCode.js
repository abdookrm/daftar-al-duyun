import { useContext, useEffect, useState } from "react";
import { Platform, TouchableOpacity as T, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { ActionButton } from "./ActionButton";
import { Icon } from "./Icon";
import {
  C,
  DirContext,
  G,
  Text,
  TYPE,
  rowDirectionOf,
  textAlignOf,
} from "./theme";

const legacyCopy = (text) => {
  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-1000px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, area.value.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (error) {}
  document.body.removeChild(area);
  return ok;
};

const writeClipboard = async (value) => {
  const text = String(value || "");
  if (typeof globalThis.daftarDesktop?.copyText === "function") {
    try {
      await globalThis.daftarDesktop.copyText(text);
      return true;
    } catch (error) {}
  }
  if (Platform.OS !== "web") {
    try {
      return (await Clipboard.setStringAsync(text)) !== false;
    } catch (error) {
      return false;
    }
  }
  if (globalThis.navigator?.clipboard?.writeText) {
    try {
      await globalThis.navigator.clipboard.writeText(text);
      return true;
    } catch (error) {}
  }
  return legacyCopy(text);
};

export const CopyCode = ({
  value,
  t,
  label,
  hint,
  onCopied,
  style,
  compact = false,
  inline = false,
  displayValue,
}) => {
  const dir = useContext(DirContext);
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
  if (inline) {
    return (
      <View style={style}>
        {!!label && (
          <Text
            style={{
              color: C.mut,
              fontSize: 12,
              fontWeight: "700",
              marginBottom: 4,
            }}
          >
            {label}
          </Text>
        )}
        <View
          style={{
            minHeight: 44,
            borderWidth: 1.5,
            borderColor: copied ? G : C.pri,
            backgroundColor: copied ? C.soft : C.bg,
            borderRadius: 8,
            paddingStart: 12,
            paddingEnd: 4,
            paddingVertical: 4,
            flexDirection: rowDirectionOf(dir),
            alignItems: "center",
            gap: 8,
          }}
        >
          <Text
            selectable
            numberOfLines={1}
            ellipsizeMode="middle"
            style={{
              flex: 1,
              minWidth: 0,
              color: C.tx,
              fontSize: compact ? 12 : 13,
              fontFamily: Platform.select({
                ios: "Menlo",
                android: "monospace",
                default: "monospace",
              }),
              textAlign: textAlignOf("ltr"),
              writingDirection: "ltr",
            }}
          >
            {displayValue ?? value}
          </Text>
          <ActionButton
            label={copied ? t("تم النسخ") : t("نسخ")}
            size="sm"
            variant={copied ? "success" : "secondary"}
            onPress={copy}
            style={{ minWidth: 72, flexGrow: 0 }}
          />
        </View>
        {!!hint && (
          <Text style={{ color: C.mut, fontSize: 12, marginTop: 4 }}>
            {hint}
          </Text>
        )}
      </View>
    );
  }
  return (
    <View style={style}>
      {!!label && (
        <Text
          style={{
            color: C.mut,
            fontSize: 12,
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
          paddingHorizontal: 12,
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
              fontSize: TYPE.caption,
              lineHeight: compact ? 15 : 17,
              fontFamily: Platform.select({
                ios: "Menlo",
                android: "monospace",
                default: "monospace",
              }),
              textAlign: textAlignOf("ltr"),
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
              fontSize: 12,
            }}
          >
            {copied ? t("تم النسخ") : t("نسخ")}
          </Text>
          <Icon
            name={copied ? "check" : "copy"}
            size={15}
            color={copied ? G : C.pri}
          />
        </View>
      </T>
      {!!hint && (
        <Text style={{ color: C.mut, fontSize: 12, marginTop: 4 }}>{hint}</Text>
      )}
    </View>
  );
};
