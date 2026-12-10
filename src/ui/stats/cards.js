import React, {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  PanResponder,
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
  Text as SvgText,
} from "react-native-svg";
import { M, Row } from "../components";
import { C, DirContext, G, R, Text, dataColor } from "../theme";
import { dateLabel } from "../../format.js";
import {
  areaPath,
  clamp,
  compactNumber,
  smoothPath,
} from "../chartMath.js";
import {
  Section,
  MiniBar,
  Money,
  colorOf,
  ltrText,
  pctText,
  rateText,
  round,
} from "./primitives.js";

export const SideCard = ({ side, stats, active, onPress, money, t }) => {
  const color = side === "to" ? G : R;
  const label = side === "to" ? t("لي") : t("عليّ");
  const change = stats.balance.change;
  return (
    <T
      onPress={onPress}
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: active ? C.soft : C.card,
        borderWidth: 2,
        borderColor: active ? color : C.bd,
        borderRadius: C.radius,
        padding: 12,
      }}
    >
      <Row>
        <M t={label} s={{ color, fontWeight: "800", fontSize: 13 }} />
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: color,
          }}
        />
      </Row>
      <Money value={stats.balance.closing} color={color} money={money} style={{ fontSize: 20, marginTop: 4 }} />
      <M
        t={t("التغير {value}", { value: money(change) })}
        s={{ color: colorOf(change), fontSize: 11, marginTop: 2 }}
      />
      <Row s={{ marginTop: 8 }}>
        <M t={t("{n} عملية", { n: stats.movement.operationCount })} s={{ fontSize: 10 }} />
        <M t={t("نشاط {pct}", { pct: pctText(stats.rates.activityRatio) })} s={{ fontSize: 10 }} />
      </Row>
    </T>
  );
};

export const BalanceCard = ({ stats, money, t, onDetails }) => {
  const balanceAdditions = Number(stats.movement.balanceAdditions);
  const additions = Number.isFinite(balanceAdditions)
    ? balanceAdditions
    : stats.movement.additions;
  const writeOffs = Math.max(
    0,
    Number(stats.movement.writtenOffDebts) || 0,
  );
  const max = Math.max(
    1,
    stats.balance.opening,
    additions,
    stats.movement.reductions,
    writeOffs,
    stats.balance.closing,
  );
  const rows = [
    [t("رصيد بداية الفترة"), stats.balance.opening, C.mut, false],
    [t("إجمالي الإضافات"), additions, C.flowAdd, false],
    [t("الخصومات والدفعات"), -stats.movement.reductions, C.flowReduce, true],
    ...(writeOffs ? [[t("ديون معدومة"), -writeOffs, C.mut, true]] : []),
    [t("رصيد نهاية الفترة"), stats.balance.closing, stats.side === "to" ? G : R, false],
  ];
  return (
    <Section
      title={t("حركة الرصيد")}
      subtitle={t("بداية + إضافات (شاملة المعدومة) − خصومات − ديون معدومة = نهاية، دون دمج «لي» مع «عليّ».")}
      action={{ label: t("تفاصيل الفترة"), on: onDetails }}
      t={t}
    >
      {rows.map(([label, value, color, negative], index) => (
        <View key={label} style={{ marginTop: index ? 9 : 0 }}>
          <Row>
            <M t={label} s={{ fontSize: 11 }} />
            <Money
              value={value}
              color={color}
              money={money}
              style={{ fontSize: 13 }}
            />
          </Row>
          <MiniBar
            value={Math.abs(value)}
            max={max}
            color={negative ? R : color}
            height={6}
          />
        </View>
      ))}
      <Row
        s={{
          marginTop: 12,
          paddingTop: 10,
          borderTopWidth: 1,
          borderColor: C.bd,
        }}
      >
        <M t={t("تغير الفترة")} />
        <Money
          value={stats.balance.change}
          color={C.tx}
          money={money}
          style={{ fontSize: 14 }}
        />
      </Row>
      <Row s={{ marginTop: 4 }}>
        <M t={t("مقارنة بالفترة السابقة")} s={{ fontSize: 10 }} />
        <M
          t={t("{value} · {pct}", {
            value: money(stats.compare.volume.delta),
            pct:
              stats.compare.volume.pct == null
                ? t("جديد")
                : pctText(stats.compare.volume.pct),
          })}
          s={{
            fontSize: 10,
            color: colorOf(stats.compare.volume.delta),
          }}
        />
      </Row>
    </Section>
  );
};

export const SeriesChart = ({ stats, money, t, onDetails }) => {
  const data = stats.series || [];
  const rtl = useContext(DirContext) === "rtl";
  const [selected, setSelected] = useState(null);
  const [width, setWidth] = useState(320);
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

  const cumulative = useMemo(() => {
    let total = 0;
    return data.map((point) => {
      total += (Number(point.additions) || 0) - (Number(point.reductions) || 0);
      return total;
    });
  }, [data]);
  const chartWidth = Math.max(240, width);
  const top = 14;
  const lineHeight = 84;
  const volumeGap = 10;
  const volumeHeight = 44;
  const height = top + lineHeight + volumeGap + volumeHeight + 18;
  const plotLeft = rtl ? 8 : 38;
  const plotRight = rtl ? chartWidth - 38 : chartWidth - 8;
  const plotWidth = Math.max(80, plotRight - plotLeft);
  const lineValues = cumulative;
  const rawMin = Math.min(0, ...lineValues);
  const rawMax = Math.max(1, ...lineValues);
  const padding = Math.max(1, (rawMax - rawMin) * 0.14);
  const min = rawMin < 0 ? rawMin - padding : 0;
  const max = rawMax + padding;
  const lineY = (value) =>
    top + ((max - clamp(value, min, max)) / (max - min)) * lineHeight;
  const x = (index) =>
    plotLeft +
    (data.length <= 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth);
  const linePoints = data.map((point, index) => ({
    x: x(index),
    y: lineY(cumulative[index] || 0),
  }));
  const baselineY = lineY(0);
  const gridValues = min < -0.005 ? [max, 0, min] : [max, max / 2, min];
  const maxVolume = Math.sqrt(
    Math.max(
      1,
      ...data.map((point) => Math.max(point.additions, point.reductions)),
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
  const labelStep = data.length > 20 ? 5 : data.length > 12 ? 3 : 1;
  const labelOf = (point) => {
    const key = String(point.label || "");
    if (point.unit === "year") return key.slice(0, 4);
    if (point.unit === "month") return key.slice(5, 7);
    return key.slice(8, 10);
  };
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
  const activeIndex = selected ?? data.length - 1;
  const active = data[activeIndex] || null;
  const gradientId = `seriesArea-${data.length}-${Math.round(max)}`;

  return (
    <Section
      title={t("اتجاه الحركة")}
      subtitle={t("التدفق التراكمي مع أعمدة حجم العمليات اليومية.")}
      action={{ label: t("عرض النافذة"), on: onDetails }}
      t={t}
    >
      <M
        t={t(
          "مقياس جذري لأعمدة الحجم يقلل تأثير القيم الشاذة؛ اسحب على الرسم لعرض القيم الحقيقية.",
        )}
        s={{ fontSize: 10, marginTop: -4, marginBottom: 4 }}
      />
      <View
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
          <Svg width={chartWidth} height={height}>
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.info} stopOpacity="0.26" />
                <Stop offset="1" stopColor={C.info} stopOpacity="0.01" />
              </LinearGradient>
            </Defs>
            {gridValues.map((value) => {
              const y = lineY(value);
              return (
                <React.Fragment key={`series-grid-${value}`}>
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
                    x={rtl ? chartWidth - 6 : 6}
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
              stroke={C.bd}
              strokeWidth={1}
            />
            {data.map((point, index) => {
              const center = x(index);
              const additionsHeight = volumeBarHeight(point.additions);
              const reductionsHeight = volumeBarHeight(point.reductions);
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
          <View
            {...panResponder.panHandlers}
            style={{
              position: "absolute",
              left: plotLeft,
              top,
              width: plotWidth,
              height: volumeBottom - top,
            }}
          />
        </Animated.View>
        <View style={{ flexDirection: "row", direction: "ltr", marginTop: 2 }}>
          {data.map((point, index) => (
            <T
              key={`series-label-${point.key}-${index}`}
              onPress={() => setSelected(selected === index ? null : index)}
              style={{ flex: 1, alignItems: "center", paddingVertical: 3 }}
            >
              {index % labelStep === 0 ? (
                <Text
                  numberOfLines={1}
                  style={{
                    textAlign: "center",
                    fontSize: 8,
                    color: selected === index ? C.tx : C.mut,
                    fontWeight: selected === index ? "800" : "500",
                  }}
                >
                  {labelOf(point)}
                </Text>
              ) : null}
            </T>
          ))}
        </View>
      </View>
      {active && (
        <Row
          s={{
            marginTop: 6,
            padding: 7,
            borderRadius: 8,
            backgroundColor: C.soft,
          }}
        >
          <M
            t={dateLabel(active.start)}
            s={{ fontSize: 10, color: C.tx, fontWeight: "700" }}
          />
          <M
            t={t("إضافات {a} · خصومات {r}", {
              a: money(active.additions),
              r: money(active.reductions),
            })}
            s={{ fontSize: 10 }}
          />
        </Row>
      )}
      <Row s={{ marginTop: 8 }}>
        <Row s={{ gap: 5 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 2,
              backgroundColor: C.flowAdd,
            }}
          />
          <M t={t("إضافات")} s={{ fontSize: 10 }} />
        </Row>
        <Row s={{ gap: 5 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 2,
              backgroundColor: C.flowReduce,
            }}
          />
          <M t={t("خصومات")} s={{ fontSize: 10 }} />
        </Row>
        <M
          t={t("آخر رصيد: {value}", { value: money(stats.balance.closing) })}
          s={{ fontSize: 10 }}
        />
      </Row>
    </Section>
  );
};

export const Matrix = ({ matrix, t, money }) => {
  const [tip, setTip] = useState(null);
  useEffect(() => setTip(null), [matrix]);
  const columns = [
    ["day", t("يومي")],
    ["week", t("أسبوعي")],
    ["month", t("شهري")],
    ["year", t("سنوي")],
  ];
  const rows = [
    ["operations", t("عدد العمليات"), (stats) => stats.movement.operationCount, String],
    ["avg", t("متوسط العملية"), (stats) => stats.rates.avgOperation, money],
    ["median", t("الوسيط"), (stats) => stats.rates.medianOperation, money],
    ["perDay", t("متوسط اليوم"), (stats) => stats.rates.avgPerCalendarDay, money],
    ["perActive", t("متوسط اليوم النشط"), (stats) => stats.rates.avgPerActiveDay, money],
    ["activity", t("نسبة الأيام النشطة"), (stats) => stats.rates.activityRatio, pctText],
    ["collection", t("معدل التحصيل"), (stats) => stats.rates.collectionRate, pctText, true],
    ["settlement", t("معدل السداد"), (stats) => stats.rates.settlementRate, pctText, true],
    ["perCustomer", t("عمليات / زبون"), (stats) => stats.rates.avgOpsPerCustomer, (value) => String(round(value))],
  ];
  return (
    <Section
      title={t("مصفوفة المعدلات")}
      subtitle={t("نفس المؤشرات عبر الفترات الأربع، للفترة المختارة.")}
      t={t}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ minWidth: 540 }}>
          <Row
            s={{
              paddingBottom: 7,
              borderBottomWidth: 1,
              borderColor: C.bd,
            }}
          >
            <M t={t("المؤشر")} s={{ width: 150, fontWeight: "800" }} />
            {columns.map(([key, label]) => (
              <M
                key={key}
                t={label}
                s={{ flex: 1, minWidth: 86, textAlign: "center", fontWeight: "800" }}
              />
            ))}
          </Row>
          {rows.map(([key, label, read, format, rate]) => (
            <Row
              key={key}
              s={{
                paddingVertical: 7,
                borderBottomWidth: 1,
                borderColor: C.bd,
              }}
            >
              <M t={label} s={{ width: 150, fontSize: 11 }} />
              {columns.map(([period, periodName]) => {
                const stats = matrix?.[period];
                if (!stats) {
                  return (
                    <Text
                      key={period}
                      style={{
                        flex: 1,
                        minWidth: 86,
                        textAlign: "center",
                        color: C.mut,
                        fontSize: 11,
                      }}
                    >
                      —
                    </Text>
                  );
                }
                const raw = read(stats);
                const capped = rate && Number(raw) > 999;
                const display = capped
                  ? rateText(raw)
                  : rate
                    ? ltrText(format(raw))
                    : format(raw);
                const cellStyle = {
                  flex: 1,
                  minWidth: 86,
                  textAlign: "center",
                  color: C.tx,
                  fontSize: 11,
                  fontWeight: "700",
                  fontVariant: ["tabular-nums"],
                };
                if (!capped) {
                  return (
                    <Text key={period} numberOfLines={1} adjustsFontSizeToFit style={cellStyle}>
                      {display}
                    </Text>
                  );
                }
                return (
                  <T
                    key={period}
                    onPress={() => setTip({ period: periodName, label, value: raw })}
                    accessibilityRole="button"
                    accessibilityLabel={t("النسبة الدقيقة: {value}", {
                      value: ltrText(pctText(raw)),
                    })}
                    style={{ flex: 1, minWidth: 86, alignItems: "center" }}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[cellStyle, { flex: 0, minWidth: 0, color: C.pri, textDecorationLine: "underline" }]}
                    >
                      {display}
                    </Text>
                  </T>
                );
              })}
            </Row>
          ))}
        </View>
      </ScrollView>
      {!!tip && (
        <Row
          s={{
            marginTop: 8,
            padding: 8,
            borderRadius: 8,
            backgroundColor: C.soft,
            justifyContent: "flex-start",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          <M
            t={t("النسبة الدقيقة")}
            s={{ fontSize: 10, color: C.tx, fontWeight: "800" }}
          />
          <Text
            style={{
              color: C.tx,
              fontSize: 10,
              fontWeight: "800",
              fontVariant: ["tabular-nums"],
            }}
          >
            {ltrText(pctText(tip.value))}
          </Text>
          <M
            t={t("{period} · {indicator}", {
              period: tip.period,
              indicator: tip.label,
            })}
            s={{ fontSize: 9 }}
          />
        </Row>
      )}
    </Section>
  );
};

export const BucketRows = ({
  rows,
  money,
  t,
  lang,
  showFrequency = false,
}) => {
  const max = Math.max(1, ...rows.map((row) => (showFrequency ? row.customers : row.total)));
  return rows.map((row, index) => (
    <View key={row.id} style={{ marginTop: index ? 9 : 0 }}>
      <Row>
        <M
          t={t(row.label?.[lang === "en" ? "en" : "ar"] || row.label?.ar || "")}
          s={{ fontSize: 11, color: C.tx, fontWeight: "700" }}
        />
        <Text
          style={{
            color: C.tx,
            fontSize: 11,
            fontWeight: "700",
            fontVariant: ["tabular-nums"],
          }}
        >
          {showFrequency
            ? t("{n} زبون", { n: row.customers })
            : `${row.count} · ${money(row.total)}`}
        </Text>
      </Row>
      <MiniBar
        value={showFrequency ? row.customers : row.total}
        max={max}
        color={dataColor(index)}
        height={5}
      />
      {!showFrequency && (
        <M
          t={t("المتوسط {avg} · {pct} من المبالغ", {
            avg: money(row.average),
            pct: pctText(row.share),
          })}
          s={{ fontSize: 9, marginTop: 2 }}
        />
      )}
    </View>
  ));
};

export const AgingRows = ({ aging, money, t, onSelect }) => {
  const colors = [C.success, C.warning, C.chart?.[3] || C.info, C.danger];
  return (
    <>
      {aging.rows.map((row, index) => {
        const content = (
          <>
            <Row>
              <M
                t={t(row.label.ar)}
                s={{ fontSize: 11, color: C.tx, fontWeight: "700" }}
              />
              <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
                {money(row.amount)}
              </Text>
            </Row>
            <MiniBar
              value={row.amount}
              max={Math.max(1, aging.openAmount)}
              color={colors[Math.min(index, colors.length - 1)]}
              height={5}
            />
            <M
              t={t("{n} دين · {c} زبون · {pct}", {
                n: row.count,
                c: row.customers,
                pct: pctText(row.share),
              })}
              s={{ fontSize: 9, marginTop: 2 }}
            />
          </>
        );
        return onSelect ? (
          <T
            key={row.id}
            onPress={() => onSelect(row)}
            style={{ marginTop: index ? 8 : 0 }}
            accessibilityRole="button"
          >
            {content}
          </T>
        ) : (
          <View key={row.id} style={{ marginTop: index ? 8 : 0 }}>
            {content}
          </View>
        );
      })}
      <Row s={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: C.bd }}>
        <M t={t("المتأخرات")} s={{ color: R, fontWeight: "700" }} />
        <Text style={{ color: R, fontWeight: "800", fontSize: 12 }}>
          {money(aging.overdueAmount)}
        </Text>
      </Row>
    </>
  );
};

export const CustomerRows = ({ customers, money, t, showRest = true }) => (
  <>
    {customers.top.map((customer) => (
      <Row
        key={String(customer.id)}
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
          >
            {customer.name || t("زبون محذوف")}
          </Text>
          <M
            t={t("{n} عملية · رصيد {balance}", {
              n: customer.operations,
              balance: money(customer.balance),
            })}
            s={{ fontSize: 10 }}
          />
        </View>
        <View style={{ alignItems: "flex-end", marginStart: 8 }}>
          <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
            {money(customer.activity)}
          </Text>
          <M
            t={t("ديون {d} · دفعات {p}", {
              d: money(customer.newDebts),
              p: money(customer.payments),
            })}
            s={{ fontSize: 9 }}
          />
        </View>
      </Row>
    ))}
    {showRest && customers.rest.count > 0 && (
      <Row
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <Row s={{ flex: 1, minWidth: 0, gap: 4 }}>
          <M t={t("بقية الزبائن")} />
          <Text style={{ color: C.mut, fontSize: 12 }}>
            {`\u200F(${customers.rest.count})\u200F`}
          </Text>
        </Row>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
          {money(customers.rest.activity)}
        </Text>
      </Row>
    )}
    {!customers.top.length && (
      <M t={t("لا توجد حركة في هذه الفترة.")} s={{ marginTop: 8 }} />
    )}
  </>
);

export const TransactionRows = ({ transactions, money, t, lang }) => (
  <>
    {transactions.top.map((row, index) => (
      <Row
        key={`${row.kind}-${row.id}-${index}`}
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
          >
            {row.customer || t("زبون محذوف")} ·{" "}
            {row.kind === "debt" ? t("دين") : t("دفعة")}
          </Text>
          <M
            t={`${dateLabel(row.date)}${row.description ? ` · ${row.description}` : ""}`}
            s={{ fontSize: 9 }}
          />
        </View>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
          {money(row.amount)}
        </Text>
      </Row>
    ))}
    {transactions.rest.count > 0 && (
      <Row
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <Row s={{ flex: 1, minWidth: 0, gap: 4 }}>
          <M t={t("بقية العمليات")} />
          <Text style={{ color: C.mut, fontSize: 12 }}>
            {`\u200F(${transactions.rest.count})\u200F`}
          </Text>
        </Row>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
          {money(transactions.rest.amount)}
        </Text>
      </Row>
    )}
    {!transactions.top.length && (
      <M t={t("لا توجد عمليات في هذه الفترة.")} s={{ marginTop: 8 }} />
    )}
  </>
);
