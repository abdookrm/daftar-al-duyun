import React from "react";
import { StatusBar, TouchableOpacity as T, View } from "react-native";
import { BlurBackdrop } from "./BlurBackdrop";
import { Row } from "./components";
import { Icon } from "./Icon";
import { C, Text } from "./theme";

export const SettingsOverlay = ({
  open,
  wideSettings,
  dir,
  windowWidth,
  onClose,
  t,
  children,
}) => {
  if (!open) return null;
  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 80,
      }}
    >
      {wideSettings && (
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
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            ...(wideSettings
              ? {
                  width: Math.min(560, Math.round(windowWidth * 0.52)),
                  ...(dir === "rtl" ? { left: 0 } : { right: 0 }),
                }
              : { left: 0, right: 0 }),
            backgroundColor: C.frosted ? C.card : C.bg,
            borderWidth: C.frosted ? 1 : 0,
            borderColor: C.glassBorder || C.bd,
            paddingTop: StatusBar.currentHeight || 44,
            overflow: "hidden",
          },
          C.frosted && wideSettings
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
            : null,
        ]}
      >
        <BlurBackdrop />
        <Row
          s={{
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderColor: C.bd,
            backgroundColor: C.frosted ? C.cardAlt : C.card,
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
            {t("الإعدادات")}
          </Text>
          <T
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("إغلاق")}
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
            <Icon name="close" size={17} color={C.tx} />
          </T>
        </Row>
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    </View>
  );
};
