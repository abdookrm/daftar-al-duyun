import React from "react";
import { TouchableOpacity as T, View } from "react-native";
import { M, Row } from "../ui/components";
import { C, Text } from "../ui/theme";
import { labelOf } from "../settings-registry";

export const SettingsDetailHeader = ({ section, dir, lang, onBack }) => (
  <Row s={{ marginBottom: 10, gap: 8 }}>
    <T
      onPress={onBack}
      style={{
        padding: 6,
        borderRadius: 10,
        backgroundColor: C.soft,
      }}
    >
      <Text
        style={{
          color: C.pri,
          fontSize: 22,
          fontWeight: "700",
          paddingHorizontal: 4,
        }}
      >
        {dir === "rtl" ? "→" : "←"}
      </Text>
    </T>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontWeight: "700", color: C.tx, fontSize: 20 }}>
        {labelOf(section.title, lang)}
      </Text>
      <M t={labelOf(section.subtitle, lang)} s={{ fontSize: 11, marginTop: 2 }} />
    </View>
  </Row>
);
