import { TouchableOpacity as T, View } from "react-native";
import { M, Row } from "../ui/components";
import { Icon } from "../ui/Icon";
import { C, Text } from "../ui/theme";
import { labelOf } from "../settings-registry";
import { isRtl } from "../i18n.js";

export const SettingsDetailHeader = ({ section, dir, lang, onBack }) => (
  <Row s={{ marginBottom: 12, gap: 8 }}>
    <T
      onPress={onBack}
      accessibilityRole="button"
      accessibilityLabel={isRtl(lang) ? "رجوع" : "Back"}
      hitSlop={6}
      style={{
        padding: 8,
        borderRadius: 8,
        backgroundColor: C.soft,
      }}
    >
      <Icon
        name={dir === "rtl" ? "arrowRight" : "arrowLeft"}
        size={21}
        color={C.priText}
        strokeWidth={2}
      />
    </T>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={{ fontWeight: "700", color: C.tx, fontSize: 20 }}>
        {labelOf(section.title, lang)}
      </Text>
      <M
        t={labelOf(section.subtitle, lang)}
        s={{ fontSize: 12, marginTop: 4 }}
      />
    </View>
  </Row>
);
