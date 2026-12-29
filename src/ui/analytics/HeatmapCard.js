import { useContext, useEffect, useState } from "react";
import { TouchableOpacity as T, View } from "react-native";
import Svg, { Rect } from "react-native-svg";
import { M, Row } from "../components";
import {
  C,
  DirContext,
  G,
  Text,
  rowDirectionOfLang,
  textAlignOfLang,
  withAlpha,
} from "../theme";
import { Section, Money } from "../stats/primitives.js";
import { dateLabel } from "../../format.js";
import { isRtl, localeOf } from "../../i18n.js";
import { FadeIn, useMeasuredWidth } from "./shared.js";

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
        <M t={t("لا توجد حركة في هذه الفترة.")} s={{ fontSize: 12 }} />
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
          flexDirection: rowDirectionOfLang(rtl),
          gap: 4,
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
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: C.radiusSm,
              backgroundColor: filter === key ? C.pri : C.soft,
            }}
          >
            <Text
              style={{
                color: filter === key ? C.onPri : C.tx,
                fontSize: 12,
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
              flexDirection: rowDirectionOfLang(rtl),
              gap: 4,
              alignItems: "flex-start",
            }}
          >
            <View
              style={{
                width: 26,
                height: gridHeight,
                justifyContent: "space-between",
              }}
            >
              {weekdayLabels.map((label, index) => (
                <View
                  key={`weekday-${index}`}
                  style={{ height: cell + gap, justifyContent: "center" }}
                >
                  <Text
                    style={{
                      color: C.mut,
                      fontSize: 12,
                      textAlign: textAlignOfLang(rtl),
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
                  flexDirection: rowDirectionOfLang(rtl),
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
                      fontSize: 12,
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
              s={{ fontSize: 12, color: C.tx, fontWeight: "800" }}
            />
            <M
              t={t("{n} عملية", { n: selectedDay.count })}
              s={{ fontSize: 12 }}
            />
            <Money
              value={selectedDay.amount}
              money={money}
              style={{ fontSize: 12 }}
            />
          </Row>
        ) : (
          <M
            t={t("اضغط على أي يوم لعرض عدد العمليات وإجمالي المبلغ.")}
            s={{ fontSize: 12 }}
          />
        )}
      </View>
      <Row s={{ marginTop: 8 }}>
        <M t={t("أقل")} s={{ fontSize: 12 }} />
        {levelColors.map((color, index) => (
          <View
            key={`level-${index}`}
            style={{
              width: 9,
              height: 9,
              borderRadius: 4,
              backgroundColor: color,
            }}
          />
        ))}
        <M t={t("أكثر")} s={{ fontSize: 12 }} />
      </Row>
    </Section>
  );
};

export const HeatmapCard = ({ heatmap, side, money, t, lang }) => (
  <Heatmap heatmap={heatmap} side={side} money={money} t={t} lang={lang} />
);
