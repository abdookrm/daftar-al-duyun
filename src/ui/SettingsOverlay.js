import { StatusBar, TouchableOpacity as T, View } from "react-native";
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
            backgroundColor: C.bg,
            borderWidth: 0,
            borderColor: C.divider,
            paddingTop: StatusBar.currentHeight || 44,
            overflow: "hidden",
          },
          wideSettings
            ? {
                borderTopRightRadius: dir === "rtl" ? 0 : C.radiusLg,
                borderBottomRightRadius: dir === "rtl" ? 0 : C.radiusLg,
                borderTopLeftRadius: dir === "rtl" ? C.radiusLg : 0,
                borderBottomLeftRadius: dir === "rtl" ? C.radiusLg : 0,
                ...C.elev.sheet,
              }
            : null,
        ]}
      >
        <Row
          s={{
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderColor: C.divider,
            backgroundColor: C.card,
          }}
        >
          <Text
            style={{
              flex: 1,
              color: C.tx,
              fontSize: 17,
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
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: C.soft,
              borderWidth: 1,
              borderColor: C.divider,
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
