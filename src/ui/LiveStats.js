import { useEffect, useRef } from "react";
import { Animated, Easing, TouchableOpacity as T, View } from "react-native";
import { Icon } from "./Icon";
import { C, Text } from "./theme";

export const LiveShareBar = ({
  ratio,
  color,
  label,
  dir = "rtl",
  height = 5,
  background = false,
  style,
}) => {
  const pct = Math.max(0, Math.min(1, Number(ratio) || 0)) * 100;
  if (background) {
    return (
      <View
        pointerEvents="none"
        style={[
          {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            overflow: "hidden",
            borderRadius: C.radius,
          },
          style,
        ]}
      >
        <View
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            width: `${pct}%`,
            backgroundColor: color,
            opacity: 0.14,
            ...(dir === "rtl" ? { right: 0 } : { left: 0 }),
          }}
        />
        <View
          style={{
            position: "absolute",
            bottom: 0,
            height: 2,
            width: `${pct}%`,
            backgroundColor: color,
            opacity: 0.65,
            ...(dir === "rtl" ? { right: 0 } : { left: 0 }),
          }}
        />
      </View>
    );
  }
  return (
    <View style={[{ marginTop: 5 }, style]}>
      <View
        style={{
          height,
          borderRadius: height / 2,
          backgroundColor: C.soft,
          overflow: "hidden",
          flexDirection: dir === "rtl" ? "row-reverse" : "row",
        }}
      >
        <View
          style={{
            width: `${pct}%`,
            height: "100%",
            backgroundColor: color,
            borderRadius: height / 2,
          }}
        />
      </View>
      {!!label && (
        <Text
          numberOfLines={1}
          style={{
            color: C.mut,
            fontSize: 9,
            fontWeight: "600",
            marginTop: 2,
            textAlign: dir === "rtl" ? "right" : "left",
          }}
        >
          {label}
        </Text>
      )}
    </View>
  );
};

export const ParallelAmount = ({ text, style, size = 10 }) =>
  text ? (
    <Text
      numberOfLines={1}
      style={[
        {
          color: C.mut,
          fontSize: size,
          fontWeight: "500",
          fontVariant: ["tabular-nums"],
          marginTop: 1,
        },
        style,
      ]}
    >
      {text}
    </Text>
  ) : null;

export const LiveStatsFab = ({ enabled, onPress, t, dir, bottom = 190 }) => {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!enabled) {
      pulse.stopAnimation();
      pulse.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.25,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [enabled, pulse]);
  const color = enabled ? C.danger : C.mut;
  return (
    <T
      onPress={onPress}
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled }}
      accessibilityLabel={
        enabled ? t("إيقاف الإحصائيات الحية") : t("تشغيل الإحصائيات الحية")
      }
      style={{
        position: "absolute",
        bottom,
        ...(dir === "rtl" ? { right: 18 } : { left: 18 }),
        minWidth: 94,
        height: 44,
        paddingHorizontal: 12,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: enabled ? C.danger : C.bd,
        backgroundColor: enabled ? C.negSoft : C.card,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        shadowColor: "#000",
        shadowOpacity: enabled ? 0.24 : 0.16,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 8,
        zIndex: 45,
      }}
    >
      <Icon name="analytics" size={19} color={color} />
      <Text style={{ color, fontWeight: "800", fontSize: 12 }}>
        {enabled ? t("مباشر") : t("لايف")}
      </Text>
      <Animated.View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: color,
          opacity: enabled ? pulse : 1,
        }}
      />
    </T>
  );
};
