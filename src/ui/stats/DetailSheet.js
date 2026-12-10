import React from "react";
import { ScrollView, View } from "react-native";
import { Btn, H, M, Row, Sheet } from "../components";
import { C, G, Text } from "../theme";
import { dateLabel } from "../../format.js";

export const movingAverage = (points, size) =>
  points.map((point, index) => {
    const slice = points.slice(Math.max(0, index - size + 1), index + 1);
    return {
      ...point,
      average:
        slice.reduce((sum, item) => sum + item.additions + item.reductions, 0) /
        Math.max(1, slice.length),
    };
  });

export const DetailSheet = ({ kind, stats, money, t, onClose }) => {
  const data = stats.windows?.[kind] || [];
  const title =
    kind === "daily"
      ? t("آخر 30 يومًا")
      : kind === "weekly"
        ? t("آخر 12 أسبوعًا")
        : kind === "monthly"
          ? t("آخر 12 شهرًا")
          : t("آخر 5 سنوات");
  if (!stats.windows || !stats.windows[kind]) {
    return (
      <Sheet onClose={onClose}>
        <H t={title} />
        <M t={t("جارٍ التحميل…")} />
        <Btn t={t("إغلاق")} c={C.mut} on={onClose} />
      </Sheet>
    );
  }
  if (!data.length) {
    return (
      <Sheet onClose={onClose}>
        <H t={title} />
        <M t={t("لا توجد بيانات.")} />
        <Btn t={t("إغلاق")} c={C.mut} on={onClose} />
      </Sheet>
    );
  }
  const max = Math.max(
    1,
    ...data.map((point) => point.additions + point.reductions),
  );
  const withAverage = movingAverage(data, kind === "daily" ? 7 : 3);
  return (
    <Sheet onClose={onClose}>
      <H t={title} />
      <M
        t={t("آخر رصيد: {value}", {
          value: money(data[data.length - 1].closing),
        })}
        s={{ marginBottom: 8 }}
      />
      {kind === "daily" && (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 4,
            marginBottom: 12,
          }}
        >
          {data.map((point) => {
            const intensity =
              (point.additions + point.reductions) / Math.max(1, max);
            return (
              <View
                key={point.key}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 6,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    intensity > 0.66
                      ? G
                      : intensity > 0.2
                        ? C.posSoft
                        : C.soft,
                  borderWidth: 1,
                  borderColor: C.bd,
                }}
              >
                <Text
                  style={{
                    color: intensity > 0.66 ? C.onPri : C.tx,
                    fontSize: 9,
                    fontWeight: "700",
                  }}
                >
                  {String(point.start).slice(8, 10)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
      <ScrollView style={{ maxHeight: 360 }}>
        {withAverage.map((point, index) => (
          <Row
            key={`${point.key}-${index}`}
            s={{
              paddingVertical: 7,
              borderTopWidth: 1,
              borderColor: C.bd,
              marginTop: 3,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
                {kind === "yearly"
                  ? String(point.start).slice(0, 4)
                  : kind === "monthly"
                    ? String(point.start).slice(0, 7)
                    : dateLabel(point.start)}
              </Text>
              <M
                t={t("{n} عملية · {a} إضافات · {r} خصومات", {
                  n: point.operations,
                  a: money(point.additions),
                  r: money(point.reductions),
                })}
                s={{ fontSize: 9 }}
              />
            </View>
            <View style={{ alignItems: "flex-end", marginStart: 8 }}>
              <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
                {money(point.closing)}
              </Text>
              <M
                t={t("متوسط متحرك {value}", { value: money(point.average) })}
                s={{ fontSize: 9 }}
              />
            </View>
          </Row>
        ))}
      </ScrollView>
      <Btn t={t("إغلاق")} c={C.mut} on={onClose} s={{ marginTop: 10 }} />
    </Sheet>
  );
};
