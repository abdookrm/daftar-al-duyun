import { View } from "react-native";
import { M, Row } from "../components";
import {
  C,
  G,
  R,
  Text,
  alignStartOfLang,
  rowDirectionOf,
  rowDirectionOfLang,
} from "../theme";

const Metric = ({ label, value, color, money, rtl }) => (
  <View
    style={{
      flexGrow: 1,
      flexBasis: "22%",
      minWidth: 64,
      alignItems: alignStartOfLang(rtl),
    }}
  >
    <Text style={{ color: C.mut, fontSize: 9, fontWeight: "700" }}>
      {label}
    </Text>
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{
        color,
        fontSize: 11,
        fontWeight: "800",
        marginTop: 1,
        fontVariant: ["tabular-nums"],
      }}
    >
      {money(value)}
    </Text>
  </View>
);

export const ChartSummary = ({ active, t, money, rtl }) => (
  <>
    <View
      style={{
        backgroundColor: C.soft,
        borderRadius: 10,
        paddingHorizontal: 8,
        paddingVertical: 6,
        marginBottom: 6,
      }}
    >
      <Row s={{ marginBottom: 4 }}>
        <Text
          numberOfLines={1}
          style={{ color: C.tx, fontSize: 11, fontWeight: "800", flex: 1 }}
        >
          {active?.tooltipLabel || active?.label || "-"}
        </Text>
      </Row>
      <View
        style={{
          flexDirection: rowDirectionOfLang(rtl),
          flexWrap: "wrap",
          gap: 6,
        }}
      >
        <Metric
          label={t("لي")}
          value={active?.to || 0}
          color={G}
          money={money}
          rtl={rtl}
        />
        <Metric
          label={t("عليّ")}
          value={active?.by || 0}
          color={R}
          money={money}
          rtl={rtl}
        />
      </View>
    </View>

    <View
      style={{
        flexDirection: rowDirectionOfLang(rtl),
        justifyContent: "center",
        gap: 10,
        marginBottom: 2,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <View
          style={{
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: G,
          }}
        />
        <M t={t("مطلوب من الزبائن")} s={{ fontSize: 10 }} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <View
          style={{
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: R,
          }}
        />
        <M t={t("مطلوب مني")} s={{ fontSize: 10 }} />
      </View>
    </View>
  </>
);
