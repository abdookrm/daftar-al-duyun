import React, { useId } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Line as SvgLine,
  Path,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import {
  chartIndexAt,
  chartPlotMetrics,
  chartPointX,
} from "../chartLayout";
import { areaPath, clamp, compactNumber, smoothPath } from "../chartMath";
import { C, G, R } from "../theme";
import { ChartLabels } from "./ChartLabels";

const axisWidth = 44;
const plotTop = 14;
const plotBottom = 8;

export const ChartCanvas = ({
  data,
  width,
  height,
  rtl,
  money,
  selected,
  onSelect,
  activeIndex,
  currentIndex,
}) => {
  const uid = useId().replace(/[:]/g, "");
  const minGap = data.length <= 7 ? 38 : data.length <= 12 ? 40 : 26;
  const { contentWidth, plotWidth } = chartPlotMetrics({
    width,
    count: data.length,
    left: rtl ? 8 : axisWidth,
    right: rtl ? axisWidth : 8,
    minGap,
  });
  const scrollable = contentWidth > width + 1;
  const plotLeft = rtl ? 8 : axisWidth;
  const plotRight = contentWidth - (rtl ? axisWidth : 8);
  const plotHeight = Math.max(40, height - plotTop - plotBottom);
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
    chartPointX({ index, count: data.length, left: plotLeft, plotWidth });
  const baselineY = scaleY(0);
  const toPoints = data.map((point, index) => ({
    x: x(index),
    y: scaleY(Number(point.to) || 0),
  }));
  const byPoints = data.map((point, index) => ({
    x: x(index),
    y: scaleY(Number(point.by) || 0),
  }));
  const gridValues = min < -0.005 ? [max, 0, min] : [max, max / 2, min];
  const gradientId = `toArea-${uid}`;
  const byGradientId = `byArea-${uid}`;

  return (
    <View style={{ width, direction: "ltr" }}>
      <ScrollView
        horizontal
        nestedScrollEnabled
        directionalLockEnabled
        scrollEnabled={scrollable}
        showsHorizontalScrollIndicator={scrollable}
        style={{ width, direction: "ltr" }}
        contentContainerStyle={{ width: contentWidth, direction: "ltr" }}
      >
        <View style={{ width: contentWidth, direction: "ltr" }}>
          <Svg width={contentWidth} height={height}>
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
                    x={rtl ? contentWidth - 6 : 6}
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
                <Path
                  d={areaPath(toPoints, baselineY)}
                  fill={`url(#${gradientId})`}
                />
                <Path
                  d={areaPath(byPoints, baselineY)}
                  fill={`url(#${byGradientId})`}
                />
              </>
            )}
            <Path
              d={smoothPath(toPoints)}
              fill="none"
              stroke={G}
              strokeWidth={2.2}
            />
            <Path
              d={smoothPath(byPoints)}
              fill="none"
              stroke={R}
              strokeWidth={2.2}
            />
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
          <Pressable
            onPress={(event) =>
              onSelect(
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
              top: plotTop,
              width: plotWidth,
              height: plotHeight,
            }}
          />
          <ChartLabels
            data={data}
            contentWidth={contentWidth}
            plotLeft={plotLeft}
            plotWidth={plotWidth}
            currentIndex={currentIndex}
            selected={selected}
            onSelect={onSelect}
            money={money}
          />
        </View>
      </ScrollView>
    </View>
  );
};
