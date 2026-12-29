import { useEffect, useState } from "react";
import { ScrollView, TouchableOpacity as T, View } from "react-native";
import { M, Row } from "../components";
import { C, Text } from "../theme";
import { Section, ltrText, pctText, rateText, round } from "./primitives.js";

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
    [
      "operations",
      t("عدد العمليات"),
      (stats) => stats.movement.operationCount,
      String,
    ],
    ["avg", t("متوسط العملية"), (stats) => stats.rates.avgOperation, money],
    ["median", t("الوسيط"), (stats) => stats.rates.medianOperation, money],
    [
      "perDay",
      t("متوسط اليوم"),
      (stats) => stats.rates.avgPerCalendarDay,
      money,
    ],
    [
      "perActive",
      t("متوسط اليوم النشط"),
      (stats) => stats.rates.avgPerActiveDay,
      money,
    ],
    [
      "activity",
      t("نسبة الأيام النشطة"),
      (stats) => stats.rates.activityRatio,
      pctText,
    ],
    [
      "collection",
      t("معدل التحصيل"),
      (stats) => stats.rates.collectionRate,
      pctText,
      true,
    ],
    [
      "settlement",
      t("معدل السداد"),
      (stats) => stats.rates.settlementRate,
      pctText,
      true,
    ],
    [
      "perCustomer",
      t("عمليات / زبون"),
      (stats) => stats.rates.avgOpsPerCustomer,
      (value) => String(round(value)),
    ],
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
              paddingBottom: 8,
              borderBottomWidth: 1,
              borderColor: C.divider,
            }}
          >
            <M t={t("المؤشر")} s={{ width: 150, fontWeight: "800" }} />
            {columns.map(([key, label]) => (
              <M
                key={key}
                t={label}
                s={{
                  flex: 1,
                  minWidth: 86,
                  textAlign: "center",
                  fontWeight: "800",
                }}
              />
            ))}
          </Row>
          {rows.map(([key, label, read, format, rate]) => (
            <Row
              key={key}
              s={{
                paddingVertical: 8,
                borderBottomWidth: 1,
                borderColor: C.divider,
              }}
            >
              <M t={label} s={{ width: 150, fontSize: 12 }} />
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
                        fontSize: 12,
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
                  fontSize: 12,
                  fontWeight: "700",
                  fontVariant: ["tabular-nums"],
                };
                if (!capped) {
                  return (
                    <Text
                      key={period}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={cellStyle}
                    >
                      {display}
                    </Text>
                  );
                }
                return (
                  <T
                    key={period}
                    onPress={() =>
                      setTip({ period: periodName, label, value: raw })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={t("النسبة الدقيقة: {value}", {
                      value: ltrText(pctText(raw)),
                    })}
                    style={{ flex: 1, minWidth: 86, alignItems: "center" }}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[
                        cellStyle,
                        {
                          flex: 0,
                          minWidth: 0,
                          color: C.priText,
                          textDecorationLine: "underline",
                        },
                      ]}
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
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <M
            t={t("النسبة الدقيقة")}
            s={{ fontSize: 12, color: C.tx, fontWeight: "800" }}
          />
          <Text
            style={{
              color: C.tx,
              fontSize: 12,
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
            s={{ fontSize: 12 }}
          />
        </Row>
      )}
    </Section>
  );
};
