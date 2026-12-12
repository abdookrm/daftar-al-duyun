import React from "react";
import { View } from "react-native";
import { C, Text, withAlpha } from "./theme";
import { isExperimentalMac } from "../experimental";

export const ExperimentalBanner = ({ t }) => {
  if (!isExperimentalMac) return null;
  return (
    <View
      style={{
        marginHorizontal: 12,
        marginTop: 6,
        marginBottom: 2,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: C.warning,
        backgroundColor: withAlpha(C.warning, 0.12),
      }}
    >
      <Text
        style={{
          color: C.warning,
          fontSize: 12,
          fontWeight: "800",
        }}
      >
        {t("نسخة تجريبية لنظام macOS")}
      </Text>
      <Text
        style={{
          color: C.tx,
          fontSize: 11,
          lineHeight: 17,
          marginTop: 3,
        }}
      >
        {t(
          "هذه النسخة للاختبار فقط. مزامنة الأجهزة وDropbox ومسح QR بالكاميرا والإشعارات والتحديث التلقائي معطلة مؤقتًا.",
        )}
      </Text>
    </View>
  );
};
