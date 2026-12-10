import React from "react";
import { View } from "react-native";
import { M } from "./components";
import { Text } from "./theme";

export const DragOverlay = ({ t }) => (
  <View
    pointerEvents="none"
    style={{
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      zIndex: 9999,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(15, 23, 42, 0.82)",
      padding: 24,
    }}
  >
    <Text
      style={{
        color: "#fff",
        fontSize: 22,
        fontWeight: "700",
        textAlign: "center",
      }}
    >
      {t("أفلت ملف النسخة الاحتياطية هنا")}
    </Text>
    <M
      t={t("سيتم استبدال البيانات بعد تأكيد رمز PIN.")}
      s={{ color: "#e2e8f0", marginTop: 8, textAlign: "center" }}
    />
  </View>
);
