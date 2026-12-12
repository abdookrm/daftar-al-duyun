import React from "react";
import { View } from "react-native";
import { Card, M } from "./components";
import { C, Text, withAlpha } from "./theme";

export const ExperimentalFeatureNotice = ({ t, title, message }) => (
  <Card>
    <View
      style={{
        borderWidth: 1,
        borderColor: C.warning,
        backgroundColor: withAlpha(C.warning, 0.1),
        borderRadius: 10,
        padding: 10,
      }}
    >
      <Text style={{ color: C.warning, fontSize: 14, fontWeight: "800" }}>
        {t(title || "غير متاح في النسخة التجريبية")}
      </Text>
      <M
        t={t(
          message ||
            "تم تعطيل هذه الميزة مؤقتًا في نسخة macOS التجريبية.",
        )}
        s={{ marginTop: 4 }}
      />
    </View>
  </Card>
);
