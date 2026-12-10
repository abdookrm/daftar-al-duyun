import React from "react";
import { View } from "react-native";
import { Btn, M, Row } from "./components";
import { C, Text } from "./theme";

export const UndoBanner = ({ undo, insets, t, onUndo, onClose }) => (
  <View
    style={{
      position: "absolute",
      left: 12,
      right: 12,
      bottom: 76 + (insets.bottom || 0),
      backgroundColor: C.card,
      borderWidth: 1,
      borderColor: C.bd,
      borderRadius: 14,
      padding: 10,
      shadowColor: "#000",
      shadowOpacity: 0.18,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 8,
      zIndex: 30,
    }}
  >
    <Row s={{ gap: 8 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: C.tx, fontWeight: "700" }}>{undo.label}</Text>
        <M t={t("يمكنك التراجع خلال 7 ثوانٍ.")} s={{ fontSize: 11 }} />
      </View>
      <Btn
        t={t("تراجع")}
        c={C.pri}
        on={onUndo}
        s={{ minWidth: 80, paddingHorizontal: 10 }}
      />
      <Btn
        t={t("إغلاق")}
        c={C.mut}
        on={onClose}
        s={{ minWidth: 64, paddingHorizontal: 8 }}
      />
    </Row>
  </View>
);
