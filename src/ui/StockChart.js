import React, {
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Animated, PanResponder, TouchableOpacity as T, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Line as SvgLine,
  Path,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { localDateKey } from "../format";
import { M, Row } from "./components";
import { Icon } from "./Icon";
import { C, DirContext, G, R, Text } from "./theme";
import { areaPath, clamp, compactNumber, smoothPath } from "./chartMath";

const metric = (label, value, color, money, rtl) => (
  <View
    key={label}
    style={{
      flexGrow: 1,
      flexBasis: "22%",
      minWidth: 64,
      alignItems: rtl ? "flex-end" : "flex-start",
    }}
  >
    <Text style={{ color: C.mut, fontSize: 9, fontWeight: "700" }}>{label}</Text>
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

const StockAreaChartBase = ({
  data = [],
  width = 320,
  t,
  height = 250,
  heading,
  money,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
}) => {
  const rtl = useContext(DirContext) === "rtl";
  const uid = useId().replace(/[:]/g, "");
  const [selected, setSelected] = useState(null);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => setSelected(null), [data]);
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [data, fade]);

  const plotTop = 14;
  const plotBottom = 8;
  const axisWidth = 44;
  const plotLeft = rtl ? 8 : axisWidth;
  const plotRight = rtl ? width - axisWidth : width - 8;
  const plotHeight = Math.max(40, height - plotTop - plotBottom);
  const plotWidth = Math.max(40, plotRight - plotLeft);
  const values = data.flatMap((point) => [
    Number(point.to) || 0,
    Number(point.by) || 0,
  ]);
  const rawMin = Math.min(0, ...values);
  const rawMax = Math.max(1, ...values);
  const padding = Math.max(1, (rawMax - rawMin) * 0.12);
  const min = rawMin < 0 ? rawMin - padding : 0;
  const max = rawMax + padding;
  const scaleY = (value) =>
    plotTop + ((max - clamp(value, min, max)) / (max - min)) * plotHeight;
  const x = (index) =>
    plotLeft +
    (data.length <= 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth);
  const baselineY = scaleY(0);
  const toPoints = data.map((point, index) => ({
    x: x(index),
    y: scaleY(Number(point.to) || 0),
  }));
  const byPoints = data.map((point, index) => ({
    x: x(index),
    y: scaleY(Number(point.by) || 0),
  }));
  const available = data
    .map((point, index) => ({ point, index }))
    .filter((item) => !item.point.future);
  const defaultIndex = available.length
    ? rtl
      ? available[0].index
      : available[available.length - 1].index
    : rtl
      ? 0
      : data.length - 1;
  const activeIndex = selected ?? defaultIndex;
  const active = data[activeIndex] || null;
  const now = new Date();
  const currentDate = localDateKey(now);
  const currentIndex = data.findIndex((point) =>
    data.length === 12
      ? point.month === now.getMonth() && point.year === now.getFullYear()
      : point.date === currentDate,
  );
  const gridValues =
    min < -0.005 ? [max, 0, min] : [max, max / 2, min];
  const step = data.length > 1 ? plotWidth / (data.length - 1) : plotWidth;
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => data.length > 0,
        onMoveShouldSetPanResponder: () => data.length > 0,
        onPanResponderGrant: (event) => {
          const next = Math.round(
            clamp(event.nativeEvent.locationX / plotWidth, 0, 1) *
              Math.max(0, data.length - 1),
          );
          setSelected(next);
        },
        onPanResponderMove: (event) => {
          const next = Math.round(
            clamp(event.nativeEvent.locationX / plotWidth, 0, 1) *
              Math.max(0, data.length - 1),
          );
          setSelected(next);
        },
      }),
    [data.length, plotWidth],
  );
  const gradientId = `toArea-${uid}`;
  const byGradientId = `byArea-${uid}`;

  return (
    <View style={{ position: "relative" }}>
      {(!!heading || !!onPrev || !!onNext) && (
        <Row s={{ marginBottom: 2 }}>
          <T
            disabled={!canPrev}
            onPress={canPrev ? onPrev : undefined}
            accessibilityRole="button"
            accessibilityLabel={t("الفترة السابقة")}
            accessibilityState={{ disabled: !canPrev }}
            style={{
              width: 38,
              height: 34,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: canPrev ? C.soft : "transparent",
              opacity: canPrev ? 1 : 0.35,
            }}
          >
            <Icon
              name={rtl ? "arrowRight" : "arrowLeft"}
              size={20}
              color={C.tx}
              strokeWidth={2}
            />
          </T>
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
          <T
            disabled={!canNext}
            onPress={canNext ? onNext : undefined}
            accessibilityRole="button"
            accessibilityLabel={t("الفترة التالية")}
            accessibilityState={{ disabled: !canNext }}
            style={{
              width: 38,
              height: 34,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: canNext ? C.soft : "transparent",
              opacity: canNext ? 1 : 0.35,
            }}
          >
            <Icon
              name={rtl ? "arrowLeft" : "arrowRight"}
              size={20}
              color={C.tx}
              strokeWidth={2}
            />
          </T>
        </Row>
      )}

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
            flexDirection: rtl ? "row-reverse" : "row",
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          {metric(t("لي"), active?.to || 0, G, money, rtl)}
          {metric(t("عليّ"), active?.by || 0, R, money, rtl)}
        </View>
      </View>

      <View style={{ flexDirection: rtl ? "row-reverse" : "row", justifyContent: "center", gap: 10, marginBottom: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: G }} />
          <M t={t("مطلوب من الزبائن")} s={{ fontSize: 10 }} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: R }} />
          <M t={t("مطلوب مني")} s={{ fontSize: 10 }} />
        </View>
      </View>

      <Animated.View
        style={{
          opacity: fade,
          transform: [
            {
              translateY: fade.interpolate({
                inputRange: [0, 1],
                outputRange: [5, 0],
              }),
            },
          ],
        }}
      >
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={G} stopOpacity="0.28" />
              <Stop offset="1" stopColor={G} stopOpacity="0.01" />
            </LinearGradient>
            <LinearGradient id={byGradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={R} stopOpacity="0.24" />
              <Stop offset="1" stopColor={R} stopOpacity="0.01" />
            </LinearGradient>
          </Defs>
          {gridValues.map((value) => {
            const y = scaleY(value);
            return (
              <React.Fragment key={`grid-${value}`}>
                <SvgLine
                  x1={plotLeft}
                  x2={plotRight}
                  y1={y}
                  y2={y}
                  stroke={C.bd}
                  strokeWidth={1}
                  strokeDasharray="2 4"
                />
                <SvgText
                  x={rtl ? width - 6 : 6}
                  y={y + 3}
                  fontSize={8}
                  fill={C.mut}
                  textAnchor={rtl ? "end" : "start"}
                >
                  {compactNumber(value)}
                </SvgText>
              </React.Fragment>
            );
          })}
          {currentIndex >= 0 && (
            <SvgLine
              x1={x(currentIndex)}
              x2={x(currentIndex)}
              y1={plotTop}
              y2={plotTop + plotHeight}
              stroke={C.pri}
              strokeWidth={1}
              strokeDasharray="3 4"
              opacity={0.45}
            />
          )}
          {toPoints.length > 1 && (
            <>
              <Path d={areaPath(toPoints, baselineY)} fill={`url(#${gradientId})`} />
              <Path d={areaPath(byPoints, baselineY)} fill={`url(#${byGradientId})`} />
            </>
          )}
          <Path d={smoothPath(toPoints)} fill="none" stroke={G} strokeWidth={2.2} />
          <Path d={smoothPath(byPoints)} fill="none" stroke={R} strokeWidth={2.2} />
          {selected !== null && data[selected] && (
            <SvgLine
              x1={x(selected)}
              x2={x(selected)}
              y1={plotTop}
              y2={plotTop + plotHeight}
              stroke={C.mut}
              strokeWidth={1}
              strokeDasharray="3 3"
            />
          )}
          {[
            [toPoints, G],
            [byPoints, R],
          ].map(([points, color], index) => {
            const point = points[activeIndex];
            if (!point) return null;
            return (
              <Circle
                key={`marker-${index}`}
                cx={point.x}
                cy={point.y}
                r={selected === activeIndex ? 4 : 3}
                fill={color}
                stroke={C.card}
                strokeWidth={1.5}
              />
            );
          })}
        </Svg>
        <View
          {...panResponder.panHandlers}
          style={{
            position: "absolute",
            left: plotLeft,
            top: plotTop,
            width: plotWidth,
            height: plotHeight,
          }}
        />
      </Animated.View>
      <M
        t={t("اسحب على الرسم لعرض القيم")}
        s={{ fontSize: 9, textAlign: "center", marginTop: 1 }}
      />

      <View style={{ height: 26, marginTop: 2 }}>
        {data.map((point, index) => {
          const slot = Math.max(
            10,
            Math.min(48, plotWidth / Math.max(1, data.length - 1)),
          );
          const labelLeft = Math.max(
            0,
            Math.min(width - slot, x(index) - slot / 2),
          );
          return (
            <T
              key={`label-${point.label}-${index}`}
              onPress={() => setSelected(selected === index ? null : index)}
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
    </View>
  );
};

export const StockAreaChart = React.memo(StockAreaChartBase);
