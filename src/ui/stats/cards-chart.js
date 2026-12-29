import React, {
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  TouchableOpacity as T,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Line as SvgLine,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { M, Row } from "../components";
import { C, DirContext, Text, alignStartOfLang } from "../theme";
import { dateLabel } from "../../format.js";
import {
  chartIndexAt,
  chartLabelLeft,
  chartLabelSlot,
  chartPlotMetrics,
  chartPointX,
} from "../chartLayout";
import { areaPath, clamp, compactNumber, smoothPath } from "../chartMath.js";
import { Section } from "./primitives.js";

export const SeriesChart = ({ stats, money, t, onDetails }) => {
  const source = stats.series || [];
  const rtl = useContext(DirContext) === "rtl";
  const uid = useId().replace(/[:]/g, "");
  const [selected, setSelected] = useState(null);
  const [width, setWidth] = useState(320);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => setSelected(null), [source]);
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [source, fade]);

  const series = useMemo(() => {
    let total = 0;
    return source.map((point) => {
      total += (Number(point.additions) || 0) - (Number(point.reductions) || 0);
      return { ...point, cumulative: total };
    });
  }, [source]);
  const data = useMemo(
    () => (rtl ? [...series].reverse() : series),
    [rtl, series],
  );
  const chartWidth = Math.max(240, width);
  const axisWidth = 38;
  const minGap = data.length <= 7 ? 38 : data.length <= 12 ? 40 : 26;
  const { contentWidth, plotWidth } = chartPlotMetrics({
    width: chartWidth,
    count: data.length,
    left: rtl ? 8 : axisWidth,
    right: rtl ? axisWidth : 8,
    minGap,
  });
  const scrollable = contentWidth > chartWidth + 1;
  const plotLeft = rtl ? 8 : axisWidth;
  const plotRight = contentWidth - (rtl ? axisWidth : 8);
  const top = 14;
  const lineHeight = 84;
  const volumeGap = 10;
  const volumeHeight = 44;
  const height = top + lineHeight + volumeGap + volumeHeight + 18;
  const lineValues = data.map((point) => Number(point.cumulative) || 0);
  const rawMin = Math.min(0, ...lineValues);
  const rawMax = Math.max(1, ...lineValues);
  const padding = Math.max(1, (rawMax - rawMin) * 0.14);
  const min = rawMin < 0 ? rawMin - padding : 0;
  const max = rawMax + padding;
  const lineY = (value) =>
    top + ((max - clamp(value, min, max)) / (max - min)) * lineHeight;
  const x = (index) =>
    chartPointX({ index, count: data.length, left: plotLeft, plotWidth });
  const linePoints = data.map((point, index) => ({
    x: x(index),
    y: lineY(Number(point.cumulative) || 0),
  }));
  const baselineY = lineY(0);
  const gridValues = min < -0.005 ? [max, 0, min] : [max, max / 2, min];
  const maxVolume = Math.sqrt(
    Math.max(
      1,
      ...data.map((point) =>
        Math.max(Number(point.additions) || 0, Number(point.reductions) || 0),
      ),
    ),
  );
  const volumeY = top + lineHeight + volumeGap;
  const volumeBottom = volumeY + volumeHeight;
  const volumeBarHeight = (value) =>
    value > 0
      ? Math.max(1, (Math.sqrt(Math.max(0, value)) / maxVolume) * volumeHeight)
      : 0;
  const barWidth = Math.max(
    1.2,
    Math.min(6, (plotWidth / Math.max(1, data.length)) * 0.28),
  );
  const labelOf = (point) => {
    const key = String(point.label || "");
    if (point.unit === "year") return key.slice(0, 4);
    if (point.unit === "month") return key.slice(5, 7);
    return key.slice(8, 10);
  };
  const defaultIndex = data.length ? (rtl ? 0 : data.length - 1) : 0;
  const activeIndex = selected ?? defaultIndex;
  const active = data[activeIndex] || null;
  const gradientId = `seriesArea-${uid}`;
  const labelSlot = chartLabelSlot({ count: data.length, plotWidth });

  return (
    <Section
      title={t("اتجاه الحركة")}
      subtitle={t("التدفق التراكمي مع أعمدة حجم العمليات اليومية.")}
      action={{ label: t("عرض النافذة"), on: onDetails }}
      t={t}
    >
      <M
        t={t(
          "مقياس جذري لأعمدة الحجم يقلل تأثير القيم الشاذة؛ اضغط على الرسم لعرض القيم الحقيقية.",
        )}
        s={{ fontSize: 12, marginTop: -4, marginBottom: 4 }}
      />
      <View
        style={{ width: "100%", direction: "ltr" }}
        onLayout={(event) => {
          const next = Math.round(event.nativeEvent.layout.width);
          if (next > 0 && next !== width) setWidth(next);
        }}
      >
        <Animated.View
          style={{
            opacity: fade,
            transform: [
              {
                translateY: fade.interpolate({
                  inputRange: [0, 1],
                  outputRange: [4, 0],
                }),
              },
            ],
          }}
        >
          <ScrollView
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            scrollEnabled={scrollable}
            showsHorizontalScrollIndicator={scrollable}
            style={{ width: chartWidth, direction: "ltr" }}
            contentContainerStyle={{ width: contentWidth, direction: "ltr" }}
          >
            <View style={{ width: contentWidth, direction: "ltr" }}>
              <Svg width={contentWidth} height={height}>
                <Defs>
                  <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={C.info} stopOpacity="0.26" />
                    <Stop offset="1" stopColor={C.info} stopOpacity="0.01" />
                  </LinearGradient>
                </Defs>
                {gridValues.map((value) => {
                  const y = lineY(value);
                  return (
                    <SvgLine
                      key={`series-grid-${value}`}
                      x1={plotLeft}
                      x2={plotRight}
                      y1={y}
                      y2={y}
                      stroke={C.divider}
                      strokeWidth={1}
                      strokeDasharray="2 4"
                    />
                  );
                })}
                {linePoints.length > 1 && (
                  <Path
                    d={areaPath(linePoints, baselineY)}
                    fill={`url(#${gradientId})`}
                  />
                )}
                <Path
                  d={smoothPath(linePoints)}
                  fill="none"
                  stroke={C.info}
                  strokeWidth={2.1}
                />
                <SvgLine
                  x1={plotLeft}
                  x2={plotRight}
                  y1={volumeY}
                  y2={volumeY}
                  stroke={C.divider}
                  strokeWidth={1}
                />
                {data.map((point, index) => {
                  const center = x(index);
                  const additionsHeight = volumeBarHeight(
                    Number(point.additions) || 0,
                  );
                  const reductionsHeight = volumeBarHeight(
                    Number(point.reductions) || 0,
                  );
                  return (
                    <React.Fragment key={`volume-${point.key}-${index}`}>
                      {additionsHeight > 0 && (
                        <Rect
                          x={center - barWidth - 0.5}
                          y={volumeY + volumeHeight - additionsHeight}
                          width={barWidth}
                          height={additionsHeight}
                          fill={C.flowAdd}
                          rx={1}
                        />
                      )}
                      {reductionsHeight > 0 && (
                        <Rect
                          x={center + 0.5}
                          y={volumeY + volumeHeight - reductionsHeight}
                          width={barWidth}
                          height={reductionsHeight}
                          fill={C.flowReduce}
                          rx={1}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
                {selected !== null && data[selected] && (
                  <SvgLine
                    x1={x(selected)}
                    x2={x(selected)}
                    y1={top}
                    y2={volumeBottom}
                    stroke={C.mut}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                )}
                {linePoints[activeIndex] && (
                  <Circle
                    cx={linePoints[activeIndex].x}
                    cy={linePoints[activeIndex].y}
                    r={selected === activeIndex ? 4 : 3}
                    fill={C.info}
                    stroke={C.card}
                    strokeWidth={1.5}
                  />
                )}
              </Svg>
              <Pressable
                onPress={(event) =>
                  setSelected(
                    chartIndexAt({
                      x: event.nativeEvent.locationX,
                      count: data.length,
                      left: 0,
                      plotWidth,
                    }),
                  )
                }
                style={{
                  position: "absolute",
                  left: plotLeft,
                  top,
                  width: plotWidth,
                  height: volumeBottom - top,
                }}
              />
              <View
                style={{
                  width: contentWidth,
                  height: 26,
                  marginTop: 4,
                  direction: "ltr",
                  position: "relative",
                }}
              >
                {data.map((point, index) => {
                  const labelLeft = chartLabelLeft({
                    x: x(index),
                    slot: labelSlot,
                    contentWidth,
                  });
                  return (
                    <T
                      key={`series-label-${point.key}-${index}`}
                      onPress={() =>
                        setSelected(selected === index ? null : index)
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${dateLabel(point.start)}: ${t(
                        "إضافات",
                      )} ${money(point.additions)}، ${t("خصومات")} ${money(
                        point.reductions,
                      )}`}
                      accessibilityState={{ selected: selected === index }}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: labelLeft,
                        width: labelSlot,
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
                          fontSize:
                            data.length <= 7 ? 12 : data.length <= 12 ? 11 : 8,
                          lineHeight: data.length <= 12 ? 14 : 11,
                          color: selected === index ? C.tx : C.mut,
                          fontWeight: selected === index ? "800" : "500",
                        }}
                      >
                        {labelOf(point)}
                      </Text>
                    </T>
                  );
                })}
              </View>
            </View>
          </ScrollView>
          <View
            pointerEvents="none"
            style={{ position: "absolute", top: 0, left: 0, right: 0 }}
          >
            {gridValues.map((value) => (
              <View
                key={`series-axis-${value}`}
                style={{
                  position: "absolute",
                  top: lineY(value) - 6,
                  [rtl ? "right" : "left"]: 0,
                  width: axisWidth,
                  paddingHorizontal: 4,
                  alignItems: alignStartOfLang(rtl),
                  backgroundColor: C.card,
                }}
              >
                <Text style={{ fontSize: 12, color: C.mut }}>
                  {compactNumber(value)}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </View>
      {active && (
        <Row
          s={{
            marginTop: 8,
            padding: 8,
            borderRadius: 8,
            backgroundColor: C.soft,
          }}
        >
          <M
            t={dateLabel(active.start)}
            s={{ fontSize: 12, color: C.tx, fontWeight: "700" }}
          />
          <M
            t={t("إضافات {a} · خصومات {r}", {
              a: money(active.additions),
              r: money(active.reductions),
            })}
            s={{ fontSize: 12 }}
          />
        </Row>
      )}
      <Row s={{ marginTop: 8 }}>
        <Row s={{ gap: 4 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: C.flowAdd,
            }}
          />
          <M t={t("إضافات")} s={{ fontSize: 12 }} />
        </Row>
        <Row s={{ gap: 4 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: C.flowReduce,
            }}
          />
          <M t={t("خصومات")} s={{ fontSize: 12 }} />
        </Row>
        <M
          t={t("آخر رصيد: {value}", { value: money(stats.balance.closing) })}
          s={{ fontSize: 12 }}
        />
      </Row>
    </Section>
  );
};
