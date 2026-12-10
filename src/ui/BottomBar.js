import React from "react";
import { Platform, TouchableOpacity as T } from "react-native";
import { Row } from "./components";
import { C, Text } from "./theme";
import { Segmented } from "./Segmented";

export const BottomBar = ({
  tab,
  sub,
  insets,
  t,
  onTab,
  onSummary,
  onSettings,
}) => (
  <Row
    s={{
      paddingHorizontal: 12,
      paddingTop: 6,
      paddingBottom: Math.max(insets.bottom, 8),
      gap: 8,
      maxWidth: 700,
      width: "100%",
      alignSelf: "center",
    }}
  >
    <Segmented
      items={[
        { key: "additions", label: t("الإضافات") },
        { key: "debts", label: t("الديون") },
      ]}
      value={sub ? null : tab}
      onChange={onTab}
      style={{ flex: 1, minWidth: 0 }}
    />
    <T
      onPress={onSummary}
      accessibilityRole="button"
      accessibilityLabel={t("الملخص والإحصائيات")}
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.glassBorder || C.bd,
        shadowColor: C.shadow,
        ...(C.frosted && Platform.OS === "web"
          ? {
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
            }
          : null),
        shadowOpacity: C.frosted ? 0.4 : 0.16,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 8,
      }}
    >
      <Text style={{ color: C.pri, fontSize: 20, lineHeight: 24 }}>
        ▤
      </Text>
    </T>
    <T
      onPress={onSettings}
      accessibilityRole="button"
      accessibilityLabel={t("الإعدادات")}
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: C.card,
        borderWidth: 1,
        borderColor: C.glassBorder || C.bd,
        shadowColor: C.shadow,
        ...(C.frosted && Platform.OS === "web"
          ? {
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
            }
          : null),
        shadowOpacity: C.frosted ? 0.4 : 0.16,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 8,
      }}
    >
      <Text style={{ color: C.pri, fontSize: 21, lineHeight: 24 }}>
        ⚙
      </Text>
    </T>
  </Row>
);
