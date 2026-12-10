import React, { useContext, useEffect, useRef, useState } from "react";
import {
  Animated,
  TextInput,
  TouchableOpacity as T,
  View,
} from "react-native";
import Svg, {
  Circle,
  Line as SvgLine,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { Btn, M, Panel, Row } from "./components";
import { C, DirContext, G, R, Text, dataColor, withAlpha } from "./theme";
import {
  Section,
  Money,
  MiniBar,
  pctText,
  round,
} from "./stats/primitives.js";
import { dateLabel } from "../format.js";
import { compactNumber } from "./chartMath.js";
import { buildCoverage } from "../analytics/insights.js";

const FadeIn = ({ trigger, children }) => {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [trigger, opacity]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
};

const useMeasuredWidth = () => {
  const [width, setWidth] = useState(320);
  const onLayout = (event) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== width) setWidth(next);
  };
  return [width, onLayout];
};

const Waterfall = ({ waterfall, money, t, currency }) => {
  const [width, onLayout] = useMeasuredWidth();
  const opening = Number(waterfall?.opening) || 0;
  const additions = Number(waterfall?.additions) || 0;
  const deductions = Number(waterfall?.deductions) || 0;
  const closing = Number(waterfall?.closing) || 0;
  const chartWidth = Math.max(250, width);
  const height = 172;
  const top = 24;
  const bottom = 8;
  const plotLeft = 8;
  const plotRight = chartWidth - 8;
  const plotWidth = Math.max(100, plotRight - plotLeft);
  const plotHeight = height - top - bottom;
  const values = [
    0,
    opening,
    opening + additions,
    opening + additions - deductions,
    closing,
  ];
  const max = Math.max(1, ...values) * 1.08;
  const min = Math.min(0, ...values);
  const y = (value) =>
    top + ((max - Math.max(min, Math.min(max, value))) / (max - min)) * plotHeight;
  const zeroY = y(0);
  const labels = {
    opening: t("رصيد البداية"),
    additions: t("إضافات الفترة"),
    deductions: t("الخصومات والدفعات"),
    closing: t("رصيد النهاية"),
  };
  const colors = {
    opening: C.info,
    additions: G,
    deductions: R,
    closing: C.mut,
  };
  const steps = [
    { id: "opening", start: 0, end: opening },
    { id: "additions", start: opening, end: opening + additions },
    {
      id: "deductions",
      start: opening + additions - deductions,
      end: opening + additions,
    },
    { id: "closing", start: 0, end: closing },
  ];
  const slot = plotWidth / 4;
  const barWidth = Math.max(16, Math.min(46, slot * 0.58));
  const center = (index) => plotLeft + slot * (index + 0.5);

  return (
    <Section
      title={t("شلال التغير في الرصيد")}
      subtitle={t("رصيد البداية + الإضافات − الخصومات = رصيد النهاية.")}
      t={t}
    >
      <M
        t={t("حركة الرصيد خلال الفترة المختارة، بالقيم الحقيقية.")}
        s={{ fontSize: 10, marginTop: -4, marginBottom: 4 }}
      />
      <View onLayout={onLayout}>
        <FadeIn trigger={`${opening}-${additions}-${deductions}-${closing}`}>
          <Svg width={chartWidth} height={height}>
            <SvgLine
              x1={plotLeft}
              x2={plotRight}
              y1={zeroY}
              y2={zeroY}
              stroke={C.bd}
              strokeWidth={1}
            />
            {steps.map((step, index) => {
              const barTop = y(Math.max(step.start, step.end));
              const barBottom = y(Math.min(step.start, step.end));
              const value = step.id === "deductions" ? -deductions : step.end - step.start;
              return (
                <React.Fragment key={step.id}>
                  <Rect
                    x={center(index) - barWidth / 2}
                    y={barTop}
                    width={barWidth}
                    height={Math.max(1, barBottom - barTop)}
                    fill={colors[step.id]}
                    opacity={step.id === "closing" ? 0.78 : 0.92}
                    rx={3}
                  />
                  <SvgText
                    x={center(index)}
                    y={Math.max(10, barTop - 5)}
                    fontSize={8}
                    fontWeight="700"
                    fill={colors[step.id]}
                    textAnchor="middle"
                  >
                    {step.id === "deductions"
                      ? deductions
                        ? `-${compactNumber(deductions)}`
                        : "0"
                      : `${step.id === "additions" ? "+" : ""}${compactNumber(Math.abs(value))}`}
                  </SvgText>
                </React.Fragment>
              );
            })}
            {[
              [0, opening],
              [1, opening + additions],
              [2, opening + additions - deductions],
            ].map(([index, value]) => (
              <SvgLine
                key={`connector-${index}`}
                x1={center(index) + barWidth / 2}
                x2={center(index + 1) - barWidth / 2}
                y1={y(value)}
                y2={y(value)}
                stroke={C.mut}
                strokeWidth={1}
                strokeDasharray="3 3"
                opacity={0.65}
              />
            ))}
          </Svg>
          <View
            style={{
              flexDirection: "row",
              direction: "ltr",
              marginTop: -2,
            }}
          >
            {steps.map((step) => (
              <View key={`waterfall-label-${step.id}`} style={{ flex: 1, minWidth: 0 }}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    textAlign: "center",
                    color: colors[step.id],
                    fontSize: 8,
                    fontWeight: "700",
                  }}
                >
                  {labels[step.id]}
                </Text>
              </View>
            ))}
          </View>
        </FadeIn>
      </View>
      <Row
        s={{
          marginTop: 8,
          paddingTop: 8,
          borderTopWidth: 1,
          borderColor: C.bd,
        }}
      >
        <M t={t("تغير الفترة")} s={{ fontSize: 11 }} />
        <Money
          value={closing - opening}
          color={C.tx}
          money={money}
          style={{ fontSize: 13 }}
        />
      </Row>
      <M
        t={t("القيم بالـ {currency}", { currency: currency || t("العملة") })}
        s={{ fontSize: 9, marginTop: 3 }}
      />
    </Section>
  );
};

const LegendRow = ({ color, title, name, share, value, money, rtl }) => (
  <View
    style={{
      flexDirection: rtl ? "row-reverse" : "row",
      alignItems: "flex-start",
      gap: 6,
      marginTop: 8,
    }}
  >
    <View
      style={{
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: color,
        marginTop: 3,
      }}
    />
    <View style={{ flex: 1, minWidth: 0 }}>
      <View
        style={{
          flexDirection: rtl ? "row-reverse" : "row",
          alignItems: "center",
          gap: 6,
        }}
      >
        <M t={title} s={{ fontSize: 10, fontWeight: "700", color: C.tx }} />
        <Text
          style={{
            color: C.mut,
            fontSize: 9,
            fontWeight: "700",
            fontVariant: ["tabular-nums"],
          }}
        >
          {pctText(share)}
        </Text>
      </View>
      <View
        style={{
          flexDirection: rtl ? "row-reverse" : "row",
          alignItems: "center",
          gap: 5,
          marginTop: 2,
        }}
      >
        <M
          t={name}
          numberOfLines={1}
          s={{
            flexShrink: 1,
            fontSize: 9,
            textAlign: rtl ? "right" : "left",
          }}
        />
        <Money value={value} money={money} style={{ fontSize: 10 }} />
      </View>
    </View>
  </View>
);

const Concentration = ({ concentration, money, t }) => {
  const [width, onLayout] = useMeasuredWidth();
  const rtl = useContext(DirContext) === "rtl";
  const total = Number(concentration?.total) || 0;
  const segments = (concentration?.segments || []).filter(
    (segment) => segment.share > 0,
  );
  const donutSize = Math.min(176, Math.max(136, width * 0.46));
  const strokeWidth = 16;
  const radius = (donutSize - strokeWidth) / 2;
  const center = donutSize / 2;
  const circumference = 2 * Math.PI * radius;
  const risk = concentration?.risk || "low";
  const riskColor =
    risk === "high" ? C.danger : risk === "medium" ? C.warning : G;
  const riskText =
    risk === "high"
      ? t("تركّز مرتفع: أكثر من نصف الرصيد لدى زبون واحد")
      : risk === "medium"
        ? t("تركّز متوسط: يُنصح بمتابعة كبار العملاء بانتظام")
        : t("توزيع متوازن ومخاطر منخفضة");
  let offset = 0;
  const arcs = segments.map((segment, index) => {
    const length = (segment.share / 100) * circumference;
    const arc = {
      ...segment,
      color: dataColor(index),
      length,
      offset,
    };
    offset += length;
    return arc;
  });
  return (
    <Section
      title={t("مؤشر التركّز والمخاطر")}
      subtitle={t("توزيع الأرصدة النشطة بين أكبر الزبائن وبقية المحفظة.")}
      t={t}
    >
      {total <= 0 ? (
        <M t={t("لا توجد أرصدة نشطة لتحليل التركّز.")} s={{ fontSize: 11 }} />
      ) : (
        <FadeIn trigger={`${concentration?.topShare}-${total}`}>
          <View onLayout={onLayout}>
            <View
              style={{
                flexDirection: rtl ? "row-reverse" : "row",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <View style={{ width: donutSize, height: donutSize, alignSelf: "center" }}>
                <Svg width={donutSize} height={donutSize}>
                  <Circle
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={C.soft}
                    strokeWidth={strokeWidth}
                  />
                  {arcs.map((arc) => (
                    <Circle
                      key={`donut-${arc.id}`}
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={strokeWidth}
                      strokeLinecap="butt"
                      strokeDasharray={`${Math.max(0, arc.length - 1.5)} ${Math.max(0, circumference - arc.length + 1.5)}`}
                      strokeDashoffset={-arc.offset}
                      transform={`rotate(-90 ${center} ${center})`}
                    />
                  ))}
                </Svg>
                <View
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: 0,
                    bottom: 0,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      color: riskColor,
                      fontSize: 23,
                      fontWeight: "900",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {`${round(concentration?.topShare)}%`}
                  </Text>
                  <M
                    t={t("أكبر زبون")}
                    s={{ fontSize: 9, textAlign: "center", color: C.mut }}
                  />
                </View>
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <LegendRow
                  color={dataColor(0)}
                  title={t("أكبر زبون")}
                  name={concentration?.top?.name || t("زبون")}
                  share={concentration?.top?.share}
                  value={concentration?.top?.amount || 0}
                  money={money}
                  rtl={rtl}
                />
                <LegendRow
                  color={dataColor(1)}
                  title={t("الثاني والثالث")}
                  name={t("{n} زبون", {
                    n: concentration?.next?.count || 0,
                  })}
                  share={concentration?.next?.share}
                  value={concentration?.next?.amount || 0}
                  money={money}
                  rtl={rtl}
                />
                <LegendRow
                  color={dataColor(2)}
                  title={t("بقية الزبائن")}
                  name={t("{n} زبون", {
                    n: concentration?.rest?.count || 0,
                  })}
                  share={concentration?.rest?.share}
                  value={concentration?.rest?.amount || 0}
                  money={money}
                  rtl={rtl}
                />
              </View>
            </View>
            <View
              style={{
                marginTop: 10,
                padding: 8,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: withAlpha(riskColor, 0.35),
                backgroundColor: withAlpha(riskColor, 0.1),
              }}
            >
              <Text
                style={{
                  color: riskColor,
                  fontWeight: "800",
                  fontSize: 10,
                  lineHeight: 15,
                }}
              >
                {riskText}
              </Text>
            </View>
          </View>
        </FadeIn>
      )}
    </Section>
  );
};

const Heatmap = ({ heatmap, side, money, t, lang }) => {
  const [width, onLayout] = useMeasuredWidth();
  const rtl = useContext(DirContext) === "rtl";
  const [filter, setFilter] = useState(side);
  const [selected, setSelected] = useState(null);
  useEffect(() => setFilter(side), [side]);
  useEffect(() => setSelected(null), [filter, side]);
  const source =
    filter === "all" ? heatmap?.all : heatmap?.[filter] || heatmap?.to;
  const days = source?.days || [];
  if (!days.length) {
    return (
      <Section
        title={t("خريطة الالتزام والنشاط")}
        subtitle={t("كثافة العمليات اليومية خلال آخر 12 أسبوعاً.")}
        t={t}
      >
        <M t={t("لا توجد حركة في هذه الفترة.")} s={{ fontSize: 11 }} />
      </Section>
    );
  }
  const firstDate = new Date(`${days[0].date}T00:00:00`);
  const startWeekday = firstDate.getDay();
  const columns = Math.max(1, Math.ceil((startWeekday + days.length) / 7));
  const gap = 2;
  const cell = Math.max(
    5,
    Math.min(22, Math.floor((width - 38) / Math.max(1, columns)) - gap),
  );
  const gridWidth = columns * (cell + gap) - gap;
  const gridHeight = 7 * (cell + gap) - gap;
  const x = (column) =>
    rtl ? (columns - 1 - column) * (cell + gap) : column * (cell + gap);
  const cells = days.map((day, index) => {
    const slot = startWeekday + index;
    return {
      ...day,
      index,
      row: slot % 7,
      column: Math.floor(slot / 7),
    };
  });
  const monthMarks = [];
  let lastMonth = "";
  for (let column = 0; column < columns; column += 1) {
    const cellForColumn = cells.find((item) => item.column === column);
    const month = cellForColumn?.date.slice(0, 7) || "";
    if (month && month !== lastMonth) {
      monthMarks.push({
        column,
        label: new Date(`${cellForColumn.date}T00:00:00`).toLocaleDateString(
          lang === "en" ? "en" : "ar",
          { month: "short" },
        ),
      });
      lastMonth = month;
    }
  }
  const levelColors = [
    withAlpha(C.mut, 0.14),
    withAlpha(G, 0.22),
    withAlpha(G, 0.42),
    withAlpha(G, 0.68),
    G,
  ];
  const weekdayLabels =
    lang === "en"
      ? ["S", "M", "T", "W", "T", "F", "S"]
      : ["أحد", "اثن", "ثلا", "أرب", "خمي", "جمع", "سبت"];
  const selectedDay = selected == null ? null : days[selected];
  return (
    <Section
      title={t("خريطة الالتزام والنشاط")}
      subtitle={t("كثافة العمليات اليومية خلال آخر 12 أسبوعاً (84 يوماً).")}
      t={t}
    >
      <View
        style={{
          flexDirection: rtl ? "row-reverse" : "row",
          gap: 5,
          marginBottom: 8,
        }}
      >
        {[
          ["all", t("الكل")],
          ["to", t("لي")],
          ["by", t("عليّ")],
        ].map(([key, label]) => (
          <T
            key={`heat-filter-${key}`}
            onPress={() => setFilter(key)}
            style={{
              paddingHorizontal: 9,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: filter === key ? C.pri : C.soft,
            }}
          >
            <Text
              style={{
                color: filter === key ? C.onPri : C.tx,
                fontSize: 10,
                fontWeight: "800",
              }}
            >
              {label}
            </Text>
          </T>
        ))}
      </View>
      <View onLayout={onLayout}>
        <FadeIn trigger={`${filter}-${source?.totalCount}`}>
          <View
            style={{
              flexDirection: rtl ? "row-reverse" : "row",
              gap: 5,
              alignItems: "flex-start",
            }}
          >
            <View style={{ width: 26, height: gridHeight, justifyContent: "space-between" }}>
              {weekdayLabels.map((label, index) => (
                <View
                  key={`weekday-${index}`}
                  style={{ height: cell + gap, justifyContent: "center" }}
                >
                  <Text
                    style={{
                      color: C.mut,
                      fontSize: 6.5,
                      textAlign: rtl ? "right" : "left",
                    }}
                  >
                    {label}
                  </Text>
                </View>
              ))}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View
                style={{
                  width: gridWidth,
                  flexDirection: rtl ? "row-reverse" : "row",
                  marginBottom: 4,
                }}
              >
                {monthMarks.map((mark) => (
                  <Text
                    key={`month-${mark.column}`}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      color: C.mut,
                      fontSize: 9.5,
                      fontWeight: "700",
                      textAlign: "center",
                    }}
                  >
                    {mark.label}
                  </Text>
                ))}
              </View>
              <Svg width={gridWidth} height={gridHeight}>
                {cells.map((day) => (
                  <Rect
                    key={`day-${day.date}`}
                    x={x(day.column)}
                    y={day.row * (cell + gap)}
                    width={cell}
                    height={cell}
                    rx={2}
                    fill={levelColors[day.level] || levelColors[0]}
                    stroke={selected === day.index ? C.tx : "transparent"}
                    strokeWidth={selected === day.index ? 1 : 0}
                    onPress={() => setSelected(day.index)}
                  />
                ))}
              </Svg>
            </View>
          </View>
        </FadeIn>
      </View>
      <View
        style={{
          marginTop: 8,
          padding: 8,
          borderRadius: 8,
          backgroundColor: C.soft,
        }}
      >
        {selectedDay ? (
          <Row>
            <M
              t={dateLabel(selectedDay.date)}
              s={{ fontSize: 10, color: C.tx, fontWeight: "800" }}
            />
            <M
              t={t("{n} عملية", { n: selectedDay.count })}
              s={{ fontSize: 10 }}
            />
            <Money value={selectedDay.amount} money={money} style={{ fontSize: 10 }} />
          </Row>
        ) : (
          <M
            t={t("اضغط على أي يوم لعرض عدد العمليات وإجمالي المبلغ.")}
            s={{ fontSize: 10 }}
          />
        )}
      </View>
      <Row s={{ marginTop: 8 }}>
        <M t={t("أقل")} s={{ fontSize: 8 }} />
        {levelColors.map((color, index) => (
          <View
            key={`level-${index}`}
            style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: color }}
          />
        ))}
        <M t={t("أكثر")} s={{ fontSize: 8 }} />
      </Row>
    </Section>
  );
};

export const WaterfallCard = ({ stats, money, t, currency }) => (
  <Waterfall waterfall={stats?.waterfall} money={money} t={t} currency={currency} />
);

export const ConcentrationCard = ({ stats, money, t }) => (
  <Concentration concentration={stats?.concentration} money={money} t={t} />
);

export const HeatmapCard = ({ heatmap, side, money, t, lang }) => (
  <Heatmap heatmap={heatmap} side={side} money={money} t={t} lang={lang} />
);

export const ExecutiveBriefCard = ({
  brief,
  side,
  money,
  t,
  onOpenStagnant,
}) => {
  if (!brief) return null;
  const lines = [];
  if (side === "to") {
    const direction =
      brief.change > 0.005
        ? t("ارتفعت")
        : brief.change < -0.005
          ? t("انخفضت")
          : t("استقرت");
    lines.push(
      t("ديون الزبائن {direction} بمقدار {value} خلال الفترة.", {
        direction,
        value: money(Math.abs(brief.change)),
      }),
    );
    lines.push(
      brief.collectionDays == null
        ? t("لا توجد دفعات كافية لحساب سرعة دوران التحصيل.")
        : t("سرعة دوران التحصيل: {days} يوماً لتصفير الرصيد النشط.", {
            days: brief.collectionDays,
          }),
    );
    lines.push(
      brief.stagnantCount
        ? t(
            "حسابات راكدة: {n} حساب بإجمالي {amount} دون حركة منذ أكثر من 30 يوماً.",
            {
              n: brief.stagnantCount,
              amount: money(brief.stagnantAmount),
            },
          )
        : t("لا توجد حسابات راكدة منذ أكثر من 30 يوماً."),
    );
  } else {
    lines.push(
      t("سدّدت {paid} مقابل التزامات جديدة {new} خلال الفترة.", {
        paid: money(brief.paid),
        new: money(brief.newObligations),
      }),
    );
    lines.push(
      t("تركّز المطالبات: أكبر {n} حسابات تمثل {pct} من الرصيد النشط.", {
        n: brief.top3Count,
        pct: pctText(brief.top3Share),
      }),
    );
    lines.push(
      brief.excessCount
        ? t("أرصدة مدفوعة مقدماً لصالحك: {n} حساب بإجمالي {amount}.", {
            n: brief.excessCount,
            amount: money(brief.excessAmount),
          })
        : t("لا توجد أرصدة مدفوعة مقدماً لصالحك."),
    );
  }
  return (
    <Section
      title={t("الملخص التنفيذي")}
      subtitle={t("قراءة سريعة لحركة السجل المختار ونقاط تحتاج متابعة.")}
      t={t}
    >
      {lines.map((line, index) => (
        <Row
          key={`brief-${index}`}
          s={{ alignItems: "flex-start", marginTop: index ? 8 : 0 }}
        >
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: index === 2 ? C.warning : C.priSoft,
              alignItems: "center",
              justifyContent: "center",
              marginHorizontal: 2,
            }}
          >
            <Text
              style={{
                color: index === 2 ? C.onPri : C.pri,
                fontSize: 10,
                fontWeight: "800",
              }}
            >
              {index + 1}
            </Text>
          </View>
          <M
            t={line}
            s={{ flex: 1, fontSize: 11, lineHeight: 18, marginHorizontal: 6 }}
          />
        </Row>
      ))}
      {side === "to" && brief.stagnantCount > 0 && !!onOpenStagnant && (
        <Btn
          t={t("عرض الحسابات الراكدة ({n})", { n: brief.stagnantCount })}
          c={C.warning}
          on={onOpenStagnant}
          s={{ marginTop: 10, paddingVertical: 8 }}
        />
      )}
    </Section>
  );
};

export const ClosureCard = ({ closure, t }) => {
  if (!closure) return null;
  return (
    <Panel s={{ padding: 10, marginBottom: 10 }}>
      <Row>
        <M t={t("إغلاق الحسابات التاريخي")} s={{ fontWeight: "700" }} />
        <M
          t={t("{closed} من {total}", {
            closed: closure.closed,
            total: closure.total,
          })}
          s={{ fontWeight: "700", color: C.tx }}
        />
      </Row>
      <MiniBar
        value={closure.closed}
        max={Math.max(1, closure.total)}
        color={G}
        height={7}
      />
      <Row s={{ marginTop: 6 }}>
        <M
          t={t("مسددة {n} ({pct})", {
            n: closure.settled,
            pct: pctText(closure.closedPct),
          })}
          s={{ fontSize: 10, color: G }}
        />
        <M
          t={t("معدومة {n} ({pct})", {
            n: closure.writtenOff,
            pct: pctText(closure.writtenOffPct),
          })}
          s={{ fontSize: 10, color: R }}
        />
        <M
          t={t("مفتوحة {n} ({pct})", {
            n: closure.open,
            pct: pctText(closure.openPct),
          })}
          s={{ fontSize: 10 }}
        />
      </Row>
    </Panel>
  );
};

export const LiquidityCard = ({
  combined,
  liquidity,
  onChange,
  money,
  t,
  open,
  onToggle,
}) => {
  const [draft, setDraft] = useState(
    Number(liquidity) > 0 ? String(liquidity) : "",
  );
  useEffect(() => {
    setDraft(Number(liquidity) > 0 ? String(liquidity) : "");
  }, [liquidity]);
  const coverage = buildCoverage(combined, liquidity);
  const save = () => onChange?.(Math.max(0, Number(draft) || 0));
  return (
    <Panel s={{ padding: 10, marginBottom: 10 }}>
      <T
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={t("السيولة والتغطية")}
      >
        <Row>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: C.tx, fontWeight: "800", fontSize: 14 }}>
              {t("السيولة والتغطية (البنك / النقد)")}
            </Text>
            <M
              t={t("اختياري · تُحفظ محلياً لحساب التغطية")}
              s={{ fontSize: 10, marginTop: 2 }}
            />
          </View>
          <Text style={{ color: C.mut, fontWeight: "800", fontSize: 18 }}>
            {open ? "−" : "+"}
          </Text>
        </Row>
      </T>
      {open && (
        <View style={{ marginTop: 10 }}>
          <Row>
            <M t={t("إجمالي الرصيد البنكي والنقدي")} s={{ fontSize: 11 }} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onEndEditing={save}
              onSubmitEditing={save}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={C.mut}
              style={{
                flex: 1,
                minWidth: 0,
                marginHorizontal: 8,
                paddingVertical: 6,
                paddingHorizontal: 9,
                borderRadius: C.radiusSm,
                borderWidth: 1,
                borderColor: C.bd,
                backgroundColor: C.soft,
                color: C.tx,
                textAlign: "center",
                fontVariant: ["tabular-nums"],
              }}
            />
          </Row>
          {coverage.hasLiquidity ? (
            <>
              <M
                t={
                  coverage.coverage == null
                    ? t("لا توجد مطالبات عليّ حالياً.")
                    : t("سيولتك تغطي {pct}% من مطالبات عليّ", {
                        pct: pctText(coverage.coverage),
                      })
                }
                s={{
                  marginTop: 8,
                  fontSize: 12,
                  fontWeight: "700",
                  color: coverage.covered ? G : C.warning,
                }}
              />
              <Row s={{ marginTop: 5 }}>
                <M t={t("المركز الشامل")} s={{ fontSize: 11 }} />
                <Money
                  value={coverage.comprehensive}
                  color={C.tx}
                  money={money}
                  style={{ fontSize: 14 }}
                />
              </Row>
              <M
                t={t("السيولة + المتبقي لي − المتبقي عليّ")}
                s={{ fontSize: 9, marginTop: 2 }}
              />
            </>
          ) : (
            <M
              t={t("أدخل رصيدك البنكي والنقدي لحساب نسبة التغطية.")}
              s={{ marginTop: 8, fontSize: 11 }}
            />
          )}
        </View>
      )}
    </Panel>
  );
};
