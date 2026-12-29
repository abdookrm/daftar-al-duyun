import { useContext } from "react";
import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { M } from "../components";
import {
  C,
  DirContext,
  G,
  rowDirectionOfLang,
  Text,
  dataColor,
  textAlignOfLang,
  withAlpha,
} from "../theme";
import { Section, Money, pctText, round } from "../stats/primitives.js";
import { FadeIn, useMeasuredWidth } from "./shared.js";

const LegendRow = ({ color, title, name, share, value, money, rtl }) => (
  <View
    style={{
      flexDirection: rowDirectionOfLang(rtl),
      alignItems: "flex-start",
      gap: 8,
      marginTop: 8,
    }}
  >
    <View
      style={{
        width: 9,
        height: 9,
        borderRadius: 4,
        backgroundColor: color,
        marginTop: 4,
      }}
    />
    <View style={{ flex: 1, minWidth: 0 }}>
      <View
        style={{
          flexDirection: rowDirectionOfLang(rtl),
          alignItems: "center",
          gap: 8,
        }}
      >
        <M t={title} s={{ fontSize: 12, fontWeight: "700", color: C.tx }} />
        <Text
          style={{
            color: C.mut,
            fontSize: 12,
            fontWeight: "700",
            fontVariant: ["tabular-nums"],
          }}
        >
          {pctText(share)}
        </Text>
      </View>
      <View
        style={{
          flexDirection: rowDirectionOfLang(rtl),
          alignItems: "center",
          gap: 4,
          marginTop: 4,
        }}
      >
        <M
          t={name}
          numberOfLines={1}
          s={{
            flexShrink: 1,
            fontSize: 12,
            textAlign: textAlignOfLang(rtl),
          }}
        />
        <Money value={value} money={money} style={{ fontSize: 12 }} />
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
        <M t={t("لا توجد أرصدة نشطة لتحليل التركّز.")} s={{ fontSize: 12 }} />
      ) : (
        <FadeIn trigger={`${concentration?.topShare}-${total}`}>
          <View onLayout={onLayout}>
            <View
              style={{
                flexDirection: rowDirectionOfLang(rtl),
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <View
                style={{
                  width: donutSize,
                  height: donutSize,
                  alignSelf: "center",
                }}
              >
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
                      fontSize: 22,
                      fontWeight: "900",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {`${round(concentration?.topShare)}%`}
                  </Text>
                  <M
                    t={t("أكبر زبون")}
                    s={{ fontSize: 12, textAlign: "center", color: C.mut }}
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
                marginTop: 12,
                padding: 8,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: withAlpha(riskColor, 0.35),
                backgroundColor: withAlpha(riskColor, 0.1),
              }}
            >
              <Text
                style={{
                  color: riskColor,
                  fontWeight: "800",
                  fontSize: 12,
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

export const ConcentrationCard = ({ stats, money, t }) => (
  <Concentration concentration={stats?.concentration} money={money} t={t} />
);
