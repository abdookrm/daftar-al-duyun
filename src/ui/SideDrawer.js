import React from "react";
import {
  StatusBar,
  TouchableOpacity as T,
  useWindowDimensions,
  View,
} from "react-native";
import { C, Text } from "./theme";
import { BlurBackdrop } from "./BlurBackdrop";

export const SideDrawer = ({
  open,
  onClose,
  title,
  children,
  headerRight,
  dir = "rtl",
  t,
  widthRatio = 0.56,
  maxWidth = 620,
}) => {
  const { width } = useWindowDimensions();
  if (!open) return null;
  const wide = width >= 760;
  const panelWidth = wide
    ? Math.min(maxWidth, Math.round(width * widthRatio))
    : width;
  const side = dir === "rtl" ? "left" : "right";
  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 85,
      }}
    >
      {wide && (
        <T
          onPress={onClose}
          accessibilityLabel={t("إغلاق")}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: C.overlay,
          }}
        />
      )}
      <View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          width: panelWidth,
          [side]: 0,
          backgroundColor: C.frosted ? C.card : C.bg,
          borderWidth: C.frosted ? 1 : 0,
          borderColor: C.glassBorder || C.bd,
          paddingTop: StatusBar.currentHeight || 44,
          overflow: "hidden",
          ...(C.frosted && wide
            ? {
                borderTopRightRadius: dir === "rtl" ? 0 : 28,
                borderBottomRightRadius: dir === "rtl" ? 0 : 28,
                borderTopLeftRadius: dir === "rtl" ? 28 : 0,
                borderBottomLeftRadius: dir === "rtl" ? 28 : 0,
                shadowColor: C.shadow,
                shadowOpacity: 0.35,
                shadowRadius: 30,
                shadowOffset: { width: 0, height: 0 },
                elevation: 18,
              }
            : null),
        }}
      >
        <BlurBackdrop />
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderColor: C.bd,
            backgroundColor: C.frosted ? C.cardAlt : C.card,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Text
            style={{
              flex: 1,
              color: C.tx,
              fontSize: 18,
              fontWeight: "800",
            }}
          >
            {title}
          </Text>
          {headerRight}
          <T
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("رجوع إلى التطبيق")}
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: C.soft,
              borderWidth: 1,
              borderColor: C.bd,
            }}
          >
            <Text style={{ color: C.tx, fontSize: 20, lineHeight: 22 }}>
              {dir === "rtl" ? "→" : "←"}
            </Text>
          </T>
        </View>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
};
