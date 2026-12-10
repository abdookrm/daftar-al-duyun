import React from "react";
import { TouchableOpacity as T, View } from "react-native";
import { Btn, M, Panel, Row } from "../components";
import { C, G, R, Text, withAlpha } from "../theme";
import { showAlert } from "../dialogs";

export const round = (value) => Math.round((Number(value) || 0) * 10) / 10;
export const pctText = (value) => `${round(value)}%`;
export const colorOf = (value) => (value > 0.005 ? G : value < -0.005 ? R : C.mut);
export const ltrText = (value) => `\u202A${value}\u202C`;
export const rateText = (value) =>
  Number(value) > 999 ? ltrText("+999%") : ltrText(pctText(value));

const comparisonBadge = (compare, t) => {
  if (!compare) return null;
  if (compare.pct == null) {
    return compare.delta > 0.005
      ? { text: t("جديد"), color: C.info }
      : null;
  }
  const arrow =
    compare.delta > 0.005 ? "▲" : compare.delta < -0.005 ? "▼" : "•";
  const sign = compare.delta > 0.005 ? "+" : "";
  return {
    text: ltrText(`${arrow} ${sign}${pctText(compare.pct)}`),
    color: colorOf(compare.delta),
  };
};

export const StatBox = ({ label, value, hint, color = C.tx, info, badge, t }) => {
  const badgeInfo = comparisonBadge(badge, t);
  return (
  <View
    style={{
      flexGrow: 1,
      flexBasis: "47%",
      minWidth: 132,
      backgroundColor: C.soft,
      borderRadius: C.radiusSm,
      padding: 10,
    }}
  >
    <Row s={{ alignItems: "center", gap: 4 }}>
      <M t={label} s={{ fontSize: 11 }} />
      {!!info && (
        <T
          onPress={() => showAlert(info.title, info.text)}
          accessibilityRole="button"
          accessibilityLabel={info.title}
          style={{
            width: 18,
            height: 18,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.bd,
          }}
        >
          <Text
            style={{
              color: C.pri,
              fontSize: 11,
              fontWeight: "800",
              lineHeight: 13,
            }}
          >
            ?
          </Text>
        </T>
      )}
    </Row>
    <Row
      s={{
        justifyContent: "flex-start",
        gap: 6,
        marginTop: 3,
        flexWrap: "wrap",
      }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          color,
          fontWeight: "800",
          fontSize: 16,
          fontVariant: ["tabular-nums"],
          flexShrink: 0,
          maxWidth: "100%",
        }}
      >
        {value}
      </Text>
      {!!badgeInfo && (
        <View
          style={{
            paddingHorizontal: 5,
            paddingVertical: 2,
            borderRadius: 999,
            backgroundColor: withAlpha(badgeInfo.color, 0.12),
            flexShrink: 0,
          }}
        >
          <Text
            style={{
              color: badgeInfo.color,
              fontSize: 9,
              fontWeight: "800",
              fontVariant: ["tabular-nums"],
            }}
          >
            {badgeInfo.text}
          </Text>
        </View>
      )}
    </Row>
    {!!hint && <M t={hint} s={{ fontSize: 10, marginTop: 2 }} />}
  </View>
  );
};

export const Chip = ({ label, active, color = C.pri, on, style }) => (
  <T
    onPress={on}
    style={[
      {
        minHeight: 38,
        paddingVertical: 9,
        paddingHorizontal: 13,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? color : C.bd,
        backgroundColor: active ? color : C.soft,
        alignItems: "center",
        justifyContent: "center",
      },
      style,
    ]}
  >
    <Text
      style={{
        color: active ? C.onPri : C.tx,
        fontWeight: "800",
        fontSize: 13,
        textAlign: "center",
      }}
    >
      {label}
    </Text>
  </T>
);

export const Section = ({ title, subtitle, children, action, t }) => (
  <Panel>
    <Row>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: C.tx, fontWeight: "800", fontSize: 15 }}>
          {title}
        </Text>
        {!!subtitle && <M t={subtitle} s={{ marginTop: 2, fontSize: 11 }} />}
      </View>
      {!!action && (
        <Btn
          t={action.label}
          c={C.mut}
          on={action.on}
          s={{
            minWidth: 0,
            maxWidth: 180,
            paddingVertical: 7,
            paddingHorizontal: 10,
          }}
        />
      )}
    </Row>
    <View style={{ marginTop: 10 }}>{children}</View>
  </Panel>
);

export const MiniBar = ({ value, max, color, height = 7 }) => (
  <View
    style={{
      height,
      borderRadius: height / 2,
      backgroundColor: C.soft,
      overflow: "hidden",
    }}
  >
    <View
      style={{
        width: `${max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0}%`,
        height: "100%",
        backgroundColor: color,
      }}
    />
  </View>
);

export const Money = ({ value, color = C.tx, money, style }) => (
  <Text
    numberOfLines={1}
    adjustsFontSizeToFit
    style={[
      {
        color,
        fontWeight: "800",
        fontVariant: ["tabular-nums"],
      },
      style,
    ]}
  >
    {money(value)}
  </Text>
);
