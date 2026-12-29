import { View } from "react-native";
import { C, Text, withAlpha } from "./theme";
import { isExperimentalMac } from "../experimental";

export const ExperimentalBanner = ({ t }) => {
  if (!isExperimentalMac) return null;
  return (
    <View
      style={{
        marginHorizontal: 12,
        marginTop: 8,
        marginBottom: 4,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: C.warning,
        backgroundColor: withAlpha(C.warning, 0.12),
      }}
    >
      <Text
        style={{
          color: C.warningText,
          fontSize: 13,
          fontWeight: "800",
        }}
      >
        {t("نسخة تجريبية لنظام macOS")}
      </Text>
      <Text
        style={{
          color: C.tx,
          fontSize: 12,
          lineHeight: 17,
          marginTop: 4,
        }}
      >
        {t(
          "هذه النسخة للاختبار فقط. مزامنة الأجهزة وDropbox ومسح QR بالكاميرا والإشعارات والتحديث التلقائي معطلة مؤقتًا.",
        )}
      </Text>
    </View>
  );
};
