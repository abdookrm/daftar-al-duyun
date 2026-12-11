import React from "react";
import { TouchableOpacity as T, View } from "react-native";
import { C, Text } from "../theme";
import {
  chartLabelLeft,
  chartLabelSlot,
  chartPointX,
} from "../chartLayout";

export const ChartLabels = ({
  data,
  contentWidth,
  plotLeft,
  plotWidth,
  currentIndex,
  selected,
  onSelect,
  money,
}) => (
  <View
    style={{
      width: contentWidth,
      height: 26,
      marginTop: 2,
      direction: "ltr",
      position: "relative",
    }}
  >
    {data.map((point, index) => {
      const slot = chartLabelSlot({ count: data.length, plotWidth });
      const x = chartPointX({
        index,
        count: data.length,
        left: plotLeft,
        plotWidth,
      });
      const labelLeft = chartLabelLeft({ x, slot, contentWidth });
      return (
        <T
          key={`label-${point.label}-${index}`}
          onPress={() => onSelect(selected === index ? null : index)}
          accessibilityRole="button"
          accessibilityLabel={`${point.label}: ${money(point.to)} / ${money(point.by)}`}
          accessibilityState={{ selected: selected === index }}
          style={{
            position: "absolute",
            top: 0,
            left: labelLeft,
            width: slot,
            alignItems: "center",
            paddingVertical: 4,
          }}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={data.length <= 7 ? 0.84 : 0.6}
            style={{
              textAlign: "center",
              fontSize: data.length <= 7 ? 12 : data.length <= 12 ? 11 : 8,
              lineHeight: data.length <= 12 ? 14 : 11,
              color: index === currentIndex ? C.tx : C.mut,
              fontWeight: index === currentIndex ? "800" : "500",
            }}
          >
            {point.label}
          </Text>
        </T>
      );
    })}
  </View>
);
