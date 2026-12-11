import React from "react";
import { TouchableOpacity as T } from "react-native";
import { Icon } from "../Icon";
import { Row } from "../components";
import { C, Text } from "../theme";

const PeriodButton = ({ disabled, onPress, label, icon }) => (
  <T
    disabled={disabled}
    onPress={disabled ? undefined : onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    style={{
      width: 38,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: disabled ? "transparent" : C.soft,
      opacity: disabled ? 0.35 : 1,
    }}
  >
    <Icon name={icon} size={20} color={C.tx} strokeWidth={2} />
  </T>
);

export const ChartHeader = ({
  rtl,
  t,
  heading,
  onPrev,
  onNext,
  canPrev,
  canNext,
}) => {
  if (!heading && !onPrev && !onNext) return null;
  return (
    <Row s={{ marginBottom: 2 }}>
      <PeriodButton
        disabled={!canPrev}
        onPress={onPrev}
        label={t("الفترة السابقة")}
        icon={rtl ? "arrowRight" : "arrowLeft"}
      />
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          textAlign: "center",
          fontSize: 13,
          fontWeight: "800",
          color: C.tx,
        }}
      >
        {heading}
      </Text>
      <PeriodButton
        disabled={!canNext}
        onPress={onNext}
        label={t("الفترة التالية")}
        icon={rtl ? "arrowLeft" : "arrowRight"}
      />
    </Row>
  );
};
