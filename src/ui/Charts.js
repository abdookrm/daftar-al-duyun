import React, { useContext, useEffect, useRef, useState } from "react";
import { ScrollView, TouchableOpacity as T, View } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Line as SvgLine,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { M, Row } from "./components";
import { C, DirContext, G, R, Text, nativeRTL } from "./theme";
import { col, f, localDateKey } from "./helpers";

export const BarChart = ({
  data,
  width,
  t,
  height = 250,
  heading,
  currency,
  money,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
}) => {
  const dir = useContext(DirContext);
  const prevGlyph = dir === "rtl" ? "›" : "‹";
  const nextGlyph = dir === "rtl" ? "‹" : "›";
  const [selected, setSelected] = useState(null);
  useEffect(() => setSelected(null), [data]);
  const top = heading ? 30 : 12;
  const bottom = 8;
  const plotHeight = height - top - bottom;
  const middle = top + plotHeight / 2;
  const max = Math.max(
    1,
    ...data.flatMap((point) => [Math.abs(point.to), Math.abs(point.by)]),
  );
  const step = (width - 16) / Math.max(1, data.length);
  const barWidth = Math.max(4, Math.min(28, step * 0.62));
  const x = (index) => 8 + (index + 0.5) * step;
  const barHeight = (value) => {
    const valueHeight = (Math.abs(Number(value) || 0) / max) * (plotHeight / 2 - 8);
    return valueHeight > 0 ? Math.max(2, valueHeight) : 0;
  };
  const percentSize = data.length > 12 ? 6 : 8;
  const now = new Date();
  const currentDate = localDateKey(now);
  const showPercent = data.length <= 12;
  const isCurrent = (point) =>
    point.current === true ||
    (data.length === 12
      ? point.month === now.getMonth() && point.year === now.getFullYear()
      : point.date === currentDate);
  const gradientKey = `${data.length}-${Math.round(max)}`;
  const toFill = `toFill-${gradientKey}`;
  const byFill = `byFill-${gradientKey}`;
  const selectedPoint =
    selected !== null && data[selected] ? data[selected] : null;
  const tooltipWidth = Math.min(236, width - 16);
  const tooltipLeft = selectedPoint
    ? Math.max(
        4,
        Math.min(width - tooltipWidth - 4, x(selected) - tooltipWidth / 2),
      )
    : 0;
  const pointTitle =
    selectedPoint?.tooltipLabel || selectedPoint?.label || "";
  return (
    <View style={{ position: "relative" }}>
      {(!!heading || !!onPrev || !!onNext) && (
        <Row s={{ marginBottom: 2 }}>
          <T
            disabled={!canPrev}
            onPress={canPrev ? onPrev : undefined}
            style={{
              width: 34,
              height: 30,
              borderRadius: 9,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: canPrev ? C.soft : "transparent",
              opacity: canPrev ? 1 : 0.35,
            }}
          >
            <Text style={{ color: C.tx, fontSize: 20, lineHeight: 22 }}>
              {prevGlyph}
            </Text>
          </T>
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              textAlign: "center",
              fontSize: 12,
              fontWeight: "700",
              color: C.tx,
            }}
          >
            {heading}
          </Text>
          <T
            disabled={!canNext}
            onPress={canNext ? onNext : undefined}
            style={{
              width: 34,
              height: 30,
              borderRadius: 9,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: canNext ? C.soft : "transparent",
              opacity: canNext ? 1 : 0.35,
            }}
          >
            <Text style={{ color: C.tx, fontSize: 20, lineHeight: 22 }}>
              {nextGlyph}
            </Text>
          </T>
        </Row>
      )}
      <Row s={{ justifyContent: "center", marginBottom: 2 }}>
        <Row s={{ marginHorizontal: 8 }}>
          <View
            style={{
              width: 9,
              height: 9,
              borderRadius: 2,
              backgroundColor: G,
              marginHorizontal: 4,
            }}
          />
          <M t={t("مطلوب من الزبائن")} />
        </Row>
        <Row s={{ marginHorizontal: 8 }}>
          <View
            style={{
              width: 9,
              height: 9,
              borderRadius: 2,
              backgroundColor: R,
              marginHorizontal: 4,
            }}
          />
          <M t={t("مطلوب مني")} />
        </Row>
      </Row>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={toFill} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={G} stopOpacity="0.55" />
            <Stop offset="1" stopColor={G} stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id={byFill} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={R} stopOpacity="0.55" />
            <Stop offset="1" stopColor={R} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        {data.map((point, index) =>
          isCurrent(point) ? (
            <Rect
              key={`today-${point.label}-${index}`}
              x={x(index) - step / 2}
              y={top}
              width={step}
              height={plotHeight}
              fill={C.soft}
            />
          ) : null,
        )}
        {[0.25, 0.75].map((ratio) => {
          const lineY = top + ratio * plotHeight;
          return (
            <SvgLine
              key={ratio}
              x1={8}
              x2={width - 8}
              y1={lineY}
              y2={lineY}
              stroke={C.bd}
              strokeWidth={1}
              strokeDasharray="3 4"
            />
          );
        })}
        <SvgLine
          x1={8}
          x2={width - 8}
          y1={middle}
          y2={middle}
          stroke={C.mut}
          strokeWidth={1.5}
        />
        {data.map((point, index) => {
          const toHeight = barHeight(point.to);
          const byHeight = barHeight(point.by);
          return (
            <React.Fragment key={`${point.label}-${index}`}>
              {toHeight > 0 && (
                <Rect
                  x={x(index) - barWidth / 2}
                  y={middle - toHeight}
                  width={barWidth}
                  height={toHeight}
                  fill={`url(#${toFill})`}
                  rx={3}
                />
              )}
              {byHeight > 0 && (
                <Rect
                  x={x(index) - barWidth / 2}
                  y={middle}
                  width={barWidth}
                  height={byHeight}
                  fill={`url(#${byFill})`}
                  rx={3}
                />
              )}
              {showPercent && toHeight > 10 && (
                <SvgText
                  x={x(index)}
                  y={Math.max(top + 7, middle - toHeight - 4)}
                  fontSize={percentSize}
                  fill={G}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {`${point.toPct}%`}
                </SvgText>
              )}
              {showPercent && byHeight > 10 && (
                <SvgText
                  x={x(index)}
                  y={Math.min(height - bottom - 2, middle + byHeight + 9)}
                  fontSize={percentSize}
                  fill={R}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {`${point.byPct}%`}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
        {data.map((point, index) => (
          <Rect
            key={`hit-${point.label}-${index}`}
            x={x(index) - step / 2}
            y={top}
            width={step}
            height={plotHeight}
            fill="rgba(0,0,0,0.001)"
            onPress={() => setSelected(selected === index ? null : index)}
          />
        ))}
        <SvgText
          x={8}
          y={top - 5}
          fontSize={8}
          fill={C.mut}
          textAnchor="start"
        >
          {`${f(max)}${currency ? ` ${currency}` : ""}`}
        </SvgText>
        <SvgText
          x={width - 8}
          y={middle - 4}
          fontSize={8}
          fill={C.mut}
          textAnchor="end"
        >
          0
        </SvgText>
      </Svg>
      <View style={{ flexDirection: "row", marginTop: 2 }}>
        {data.map((point, index) => (
          <T
            key={`label-${point.label}-${index}`}
            onPress={() => setSelected(selected === index ? null : index)}
            style={{ flex: 1, alignItems: "center", paddingVertical: 2 }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
              style={{
                textAlign: "center",
                fontSize: data.length > 7 ? 8 : 9,
                color: isCurrent(point) ? C.tx : C.mut,
                fontWeight: isCurrent(point) ? "700" : "400",
              }}
            >
              {point.label}
            </Text>
          </T>
        ))}
      </View>
      {selectedPoint && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: heading ? 22 : 2,
            left: tooltipLeft,
            width: tooltipWidth,
            backgroundColor: "#fff",
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.bd,
            padding: 10,
            shadowColor: "#000",
            shadowOpacity: 0.16,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
            zIndex: 20,
          }}
        >
          <Text
            numberOfLines={1}
            style={{ fontWeight: "700", color: C.tx, fontSize: 12 }}
          >
            {pointTitle}
          </Text>
          <Row s={{ marginTop: 4 }}>
            <M t={t("داخل")} />
            <Text style={{ color: G, fontWeight: "700", fontSize: 12 }}>
              {money(selectedPoint.cashIn)}
            </Text>
          </Row>
          <Row>
            <M t={t("خارج")} />
            <Text style={{ color: R, fontWeight: "700", fontSize: 12 }}>
              {money(selectedPoint.cashOut)}
            </Text>
          </Row>
          <Row>
            <M t={t("صافي الحركة")} />
            <Text
              style={{
                color: col(selectedPoint.netFlow),
                fontWeight: "700",
                fontSize: 12,
              }}
            >
              {money(selectedPoint.netFlow)}
            </Text>
          </Row>
          <M
            t={t("ديون: {d} · دفعات: {p}", {
              d: selectedPoint.debtCount,
              p: selectedPoint.payCount,
            })}
            s={{ fontSize: 11, marginTop: 2 }}
          />
        </View>
      )}
    </View>
  );
};

export const ChartPager = ({ pages, width, t, currency, money }) => {
  const [page, setPage] = useState(0);
  const ref = useRef(null);
  const reverse = nativeRTL;
  const visualIndex = (index) => (reverse ? pages.length - 1 - index : index);
  const pageFromOffset = (offset) => {
    const visual = Math.max(
      0,
      Math.min(pages.length - 1, Math.round(offset / width)),
    );
    return reverse ? pages.length - 1 - visual : visual;
  };
  const go = (index) => {
    setPage(index);
    ref.current?.scrollTo({ x: visualIndex(index) * width, animated: true });
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      ref.current?.scrollTo({
        x: visualIndex(page) * width,
        animated: false,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [width, pages.length, reverse]);
  return (
    <View>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width }}
        onMomentumScrollEnd={(event) =>
          setPage(pageFromOffset(event.nativeEvent.contentOffset.x))
        }
      >
        {pages.map((item) => (
          <View key={item.key} style={{ width }}>
            <BarChart
              data={item.data}
              width={width}
              t={t}
              heading={item.heading}
              currency={currency}
              money={money}
              onPrev={item.onPrev}
              onNext={item.onNext}
              canPrev={item.canPrev}
              canNext={item.canNext}
            />
          </View>
        ))}
      </ScrollView>
      <Row
        s={{
          marginTop: 10,
          padding: 4,
          borderRadius: 12,
          backgroundColor: C.soft,
        }}
      >
        {pages.map((item, index) => (
          <T
            key={item.key}
            onPress={() => go(index)}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 9,
              backgroundColor: page === index ? C.card : "transparent",
              borderWidth: page === index ? 1 : 0,
              borderColor: C.bd,
              shadowColor: "#000",
              shadowOpacity: page === index ? 0.08 : 0,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 2 },
              elevation: page === index ? 2 : 0,
            }}
          >
            {page === index && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: -7,
                  alignSelf: "center",
                  width: 0,
                  height: 0,
                  borderLeftWidth: 5,
                  borderRightWidth: 5,
                  borderBottomWidth: 6,
                  borderLeftColor: "transparent",
                  borderRightColor: "transparent",
                  borderBottomColor: C.pri,
                }}
              />
            )}
            <Text
              style={{
                color: page === index ? C.pri : C.mut,
                fontWeight: page === index ? "700" : "400",
                fontSize: 12,
                textAlign: "center",
              }}
            >
              {item.title}
            </Text>
          </T>
        ))}
      </Row>
    </View>
  );
};

