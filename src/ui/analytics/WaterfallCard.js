import { Fragment } from "react";
import { View } from "react-native";
import Svg, { Line as SvgLine, Rect, Text as SvgText } from "react-native-svg";
import { M, Row } from "../components";
import { C, G, R, Text } from "../theme";
import { Section, Money } from "../stats/primitives.js";
import { compactNumber } from "../chartMath.js";
import { FadeIn, useMeasuredWidth } from "./shared.js";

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
    top +
    ((max - Math.max(min, Math.min(max, value))) / (max - min)) * plotHeight;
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
        s={{ fontSize: 12, marginTop: -4, marginBottom: 4 }}
      />
      <View onLayout={onLayout}>
        <FadeIn trigger={`${opening}-${additions}-${deductions}-${closing}`}>
          <Svg width={chartWidth} height={height}>
            <SvgLine
              x1={plotLeft}
              x2={plotRight}
              y1={zeroY}
              y2={zeroY}
              stroke={C.divider}
              strokeWidth={1}
            />
            {steps.map((step, index) => {
              const barTop = y(Math.max(step.start, step.end));
              const barBottom = y(Math.min(step.start, step.end));
              const value =
                step.id === "deductions" ? -deductions : step.end - step.start;
              return (
                <Fragment key={step.id}>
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
                </Fragment>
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
              <View
                key={`waterfall-label-${step.id}`}
                style={{ flex: 1, minWidth: 0 }}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    textAlign: "center",
                    color: colors[step.id],
                    fontSize: 12,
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
          borderColor: C.divider,
        }}
      >
        <M t={t("تغير الفترة")} s={{ fontSize: 12 }} />
        <Money
          value={closing - opening}
          color={C.tx}
          money={money}
          style={{ fontSize: 13 }}
        />
      </Row>
      <M
        t={t("القيم بالـ {currency}", { currency: currency || t("العملة") })}
        s={{ fontSize: 12, marginTop: 4 }}
      />
    </Section>
  );
};

export const WaterfallCard = ({ stats, money, t, currency }) => (
  <Waterfall
    waterfall={stats?.waterfall}
    money={money}
    t={t}
    currency={currency}
  />
);
