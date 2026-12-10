import React from "react";
import { TouchableOpacity as T, View } from "react-native";
import { Btn, M, Panel, Row } from "../components";
import { C, G, R, Text } from "../theme";
import { showAlert } from "../dialogs";

export const round = (value) => Math.round((Number(value) || 0) * 10) / 10;
export const pctText = (value) => `${round(value)}%`;
export const colorOf = (value) => (value > 0.005 ? G : value < -0.005 ? R : C.mut);

export const StatBox = ({ label, value, hint, color = C.tx, info, t }) => (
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
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{
        color,
        fontWeight: "800",
        fontSize: 16,
        marginTop: 3,
        fontVariant: ["tabular-nums"],
      }}
    >
      {value}
    </Text>
    {!!hint && <M t={hint} s={{ fontSize: 10, marginTop: 2 }} />}
  </View>
);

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
