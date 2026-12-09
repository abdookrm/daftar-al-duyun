import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, TouchableOpacity as T, View } from "react-native";
import { Btn, H, M, Panel, Row, Sheet } from "./components";
import { C, G, R, Text } from "./theme";
import {
  addDaysKey,
  addMonthsKey,
  buildAnalytics,
} from "../analytics-core.js";
import {
  analyticsSignature,
  clearAnalyticsCache,
  getCachedAnalytics,
} from "../analytics-cache.js";
import { dateLabel, localDateKey } from "../format.js";

const round = (value) => Math.round((Number(value) || 0) * 10) / 10;
const pctText = (value) => `${round(value)}%`;
const colorOf = (value) => (value > 0.005 ? G : value < -0.005 ? R : C.mut);

const StatBox = ({ label, value, hint, color = C.tx, t }) => (
  <View
    style={{
      flexGrow: 1,
      flexBasis: "47%",
      minWidth: 132,
      backgroundColor: C.soft,
      borderRadius: C.radiusSm,
      padding: 10,
    }}
  >
    <M t={label} s={{ fontSize: 11 }} />
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{
        color,
        fontWeight: "800",
        fontSize: 16,
        marginTop: 3,
        fontVariant: ["tabular-nums"],
      }}
    >
      {value}
    </Text>
    {!!hint && <M t={hint} s={{ fontSize: 10, marginTop: 2 }} />}
  </View>
);

const Chip = ({ label, active, color = C.pri, on, style }) => (
  <T
    onPress={on}
    style={[
      {
        paddingVertical: 8,
        paddingHorizontal: 11,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? color : C.bd,
        backgroundColor: active ? color : C.soft,
      },
      style,
    ]}
  >
    <Text
      style={{
        color: active ? C.onPri : C.tx,
        fontWeight: "700",
        fontSize: 12,
        textAlign: "center",
      }}
    >
      {label}
    </Text>
  </T>
);

const Section = ({ title, subtitle, children, action, t }) => (
  <Panel>
    <Row>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: C.tx, fontWeight: "800", fontSize: 15 }}>
          {title}
        </Text>
        {!!subtitle && <M t={subtitle} s={{ marginTop: 2, fontSize: 11 }} />}
      </View>
      {!!action && (
        <Btn
          t={action.label}
          c={C.mut}
          on={action.on}
          s={{
            minWidth: 0,
            maxWidth: 180,
            paddingVertical: 7,
            paddingHorizontal: 10,
          }}
        />
      )}
    </Row>
    <View style={{ marginTop: 10 }}>{children}</View>
  </Panel>
);

const MiniBar = ({ value, max, color, height = 7 }) => (
  <View
    style={{
      height,
      borderRadius: height / 2,
      backgroundColor: C.soft,
      overflow: "hidden",
    }}
  >
    <View
      style={{
        width: `${max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0}%`,
        height: "100%",
        backgroundColor: color,
      }}
    />
  </View>
);

const Money = ({ value, color = C.tx, money, style }) => (
  <Text
    numberOfLines={1}
    adjustsFontSizeToFit
    style={[
      {
        color,
        fontWeight: "800",
        fontVariant: ["tabular-nums"],
      },
      style,
    ]}
  >
    {money(value)}
  </Text>
);

const SideCard = ({ side, stats, active, onPress, money, t }) => {
  const color = side === "to" ? G : R;
  const label = side === "to" ? t("لي") : t("عليّ");
  const change = stats.balance.change;
  return (
    <T
      onPress={onPress}
      style={{
        flexGrow: 1,
        flexBasis: "47%",
        minWidth: 150,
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

const BalanceCard = ({ stats, money, t, onDetails }) => {
  const addColor = stats.side === "to" ? G : R;
  const max = Math.max(
    1,
    stats.balance.opening,
    stats.movement.additions,
    stats.movement.reductions,
    stats.balance.closing,
  );
  const rows = [
    [t("رصيد بداية الفترة"), stats.balance.opening, C.mut, false],
    [t("إجمالي الإضافات"), stats.movement.additions, addColor, false],
    [t("الخصومات والدفعات"), -stats.movement.reductions, G, true],
    [t("رصيد نهاية الفترة"), stats.balance.closing, stats.side === "to" ? G : R, false],
  ];
  return (
    <Section
      title={t("حركة الرصيد")}
      subtitle={t("بداية + إضافات − خصومات = نهاية، دون دمج «لي» مع «عليّ».")}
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
        <M t={t("صافي التغير")} />
        <Money
          value={stats.balance.change}
          color={colorOf(stats.balance.change)}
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

const SeriesChart = ({ stats, money, t, onDetails }) => {
  const data = stats.series || [];
  const max = Math.max(
    1,
    ...data.map((point) => Math.max(point.additions, point.reductions)),
  );
  const addColor = stats.side === "to" ? G : R;
  const step = data.length > 20 ? 5 : data.length > 12 ? 3 : 1;
  const labelOf = (point) => {
    const key = String(point.label || "");
    if (point.unit === "year") return key.slice(0, 4);
    if (point.unit === "month") return key.slice(5, 7);
    return key.slice(8, 10);
  };
  return (
    <Section
      title={t("اتجاه الحركة")}
      subtitle={t("الإضافات والخصومات خلال الفترة المختارة.")}
      action={{ label: t("عرض النافذة"), on: onDetails }}
      t={t}
    >
      <View
        style={{
          height: 150,
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 2,
        }}
      >
        {data.map((point, index) => (
          <View
            key={`${point.key}-${index}`}
            style={{ flex: 1, alignItems: "center", justifyContent: "flex-end" }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 1,
                height: 118,
              }}
            >
              <View
                style={{
                  width: 5,
                  height: Math.max(
                    1,
                    (point.additions / max) * 110,
                  ),
                  backgroundColor: addColor,
                  borderRadius: 2,
                }}
              />
              <View
                style={{
                  width: 5,
                  height: Math.max(
                    1,
                    (point.reductions / max) * 110,
                  ),
                  backgroundColor: G,
                  borderRadius: 2,
                }}
              />
            </View>
            {index % step === 0 && (
              <M t={labelOf(point)} s={{ fontSize: 8, marginTop: 3 }} />
            )}
          </View>
        ))}
      </View>
      <Row s={{ marginTop: 8 }}>
        <Row s={{ gap: 5 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: addColor }} />
          <M t={t("إضافات")} s={{ fontSize: 10 }} />
        </Row>
        <Row s={{ gap: 5 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: G }} />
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

const Matrix = ({ matrix, t, money }) => {
  const columns = [
    ["day", t("يومي")],
    ["week", t("أسبوعي")],
    ["month", t("شهري")],
    ["year", t("سنوي")],
  ];
  const rows = [
    ["operations", t("عدد العمليات"), (stats) => String(stats.movement.operationCount)],
    ["avg", t("متوسط العملية"), (stats) => money(stats.rates.avgOperation)],
    ["median", t("الوسيط"), (stats) => money(stats.rates.medianOperation)],
    ["perDay", t("متوسط اليوم"), (stats) => money(stats.rates.avgPerCalendarDay)],
    ["perActive", t("متوسط اليوم النشط"), (stats) => money(stats.rates.avgPerActiveDay)],
    ["activity", t("نسبة الأيام النشطة"), (stats) => pctText(stats.rates.activityRatio)],
    ["collection", t("معدل التحصيل"), (stats) => pctText(stats.rates.collectionRate)],
    ["settlement", t("معدل السداد"), (stats) => pctText(stats.rates.settlementRate)],
    ["perCustomer", t("عمليات / زبون"), (stats) => String(round(stats.rates.avgOpsPerCustomer))],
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
          {rows.map(([key, label, value]) => (
            <Row
              key={key}
              s={{
                paddingVertical: 7,
                borderBottomWidth: 1,
                borderColor: C.bd,
              }}
            >
              <M t={label} s={{ width: 150, fontSize: 11 }} />
              {columns.map(([period]) => (
                <Text
                  key={period}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    flex: 1,
                    minWidth: 86,
                    textAlign: "center",
                    color: C.tx,
                    fontSize: 11,
                    fontWeight: "700",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {value(matrix[period])}
                </Text>
              ))}
            </Row>
          ))}
        </View>
      </ScrollView>
    </Section>
  );
};

const BucketRows = ({ rows, money, t, showFrequency = false }) => {
  const max = Math.max(1, ...rows.map((row) => (showFrequency ? row.customers : row.total)));
  return rows.map((row, index) => (
    <View key={row.id} style={{ marginTop: index ? 9 : 0 }}>
      <Row>
        <M
          t={t(row.label.ar)}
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
        color={C.pri}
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

const AgingRows = ({ aging, money, t }) => (
  <>
    {aging.rows.map((row, index) => (
      <View key={row.id} style={{ marginTop: index ? 8 : 0 }}>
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
          color={index >= 2 ? R : G}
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
      </View>
    ))}
    <Row s={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: C.bd }}>
      <M t={t("المتأخرات")} s={{ color: R, fontWeight: "700" }} />
      <Text style={{ color: R, fontWeight: "800", fontSize: 12 }}>
        {money(aging.overdueAmount)}
      </Text>
    </Row>
  </>
);

const CustomerRows = ({ customers, money, t, showRest = true }) => (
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
        <M t={t("بقية الزبائن ({n})", { n: customers.rest.count })} />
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

const TransactionRows = ({ transactions, money, t, lang }) => (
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
        <M t={t("بقية العمليات ({n})", { n: transactions.rest.count })} />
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

const movingAverage = (points, size) =>
  points.map((point, index) => {
    const slice = points.slice(Math.max(0, index - size + 1), index + 1);
    return {
      ...point,
      average:
        slice.reduce((sum, item) => sum + item.additions + item.reductions, 0) /
        Math.max(1, slice.length),
    };
  });

const DetailSheet = ({ kind, stats, money, t, onClose }) => {
  const data = stats.windows?.[kind] || [];
  const title =
    kind === "daily"
      ? t("آخر 30 يومًا")
      : kind === "weekly"
        ? t("آخر 12 أسبوعًا")
        : kind === "monthly"
          ? t("آخر 12 شهرًا")
          : t("آخر 5 سنوات");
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

export const StatsCenter = ({ state, t, lang, money, dataSignature = "" }) => {
  const today = localDateKey();
  const [side, setSide] = useState("to");
  const [period, setPeriod] = useState("month");
  const [anchor, setAnchor] = useState(today);
  const [topLimit, setTopLimit] = useState(7);
  const [detail, setDetail] = useState(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [lastRefresh, setLastRefresh] = useState(() => Date.now());
  const signature = useMemo(
    () => analyticsSignature(dataSignature || `${state?.ts || 0}:${state?.nid || 0}`),
    [dataSignature, state?.ts, state?.nid],
  );

  const report = useMemo(
    () =>
      getCachedAnalytics(
        signature,
        { period, anchor, lang, topLimit, today },
        () =>
          buildAnalytics(state, {
            period,
            anchor,
            lang,
            topLimit,
            today,
          }),
      ),
    [
      state,
      signature,
      period,
      anchor,
      lang,
      topLimit,
      today,
      refreshToken,
    ],
  );
  const matrix = useMemo(() => {
    const forPeriod = (value) =>
      getCachedAnalytics(
        signature,
        {
          period: value,
          anchor,
          lang,
          topLimit,
          today,
          includeWindows: false,
        },
        () =>
          buildAnalytics(state, {
            period: value,
            anchor,
            lang,
            topLimit,
            today,
            includeWindows: false,
          }),
      )[side];
    return {
      day: forPeriod("day"),
      week: forPeriod("week"),
      month: forPeriod("month"),
      year: forPeriod("year"),
    };
  }, [state, signature, anchor, lang, topLimit, today, side, refreshToken]);

  useEffect(() => {
    const next = new Date();
    next.setHours(24, 0, 0, 0);
    const timer = setTimeout(() => {
      setRefreshToken((value) => value + 1);
      setLastRefresh(Date.now());
    }, Math.max(1000, next.getTime() - Date.now()));
    return () => clearTimeout(timer);
  }, []);

  const refreshStats = () => {
    clearAnalyticsCache();
    setRefreshToken((value) => value + 1);
    setLastRefresh(Date.now());
  };
  const stats = report[side];
  const shift = (delta) => {
    if (period === "day") setAnchor((value) => addDaysKey(value, delta));
    else if (period === "week") setAnchor((value) => addDaysKey(value, delta * 7));
    else if (period === "year")
      setAnchor((value) => addMonthsKey(value, delta * 12));
    else setAnchor((value) => addMonthsKey(value, delta));
  };
  const canNext = anchor < today;
  const maxAmount = Math.max(
    1,
    ...stats.buckets.map((bucket) => bucket.total),
  );
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <H t={t("مركز الإحصائيات")} />
        <Row s={{ gap: 8, marginTop: -4, marginBottom: 8 }}>
          <M
            t={t("آخر تحديث: {time}", {
              time: new Date(lastRefresh).toLocaleTimeString(
                lang === "en" ? "en" : "ar",
              ),
            })}
            s={{ flex: 1, fontSize: 10 }}
          />
          <Btn
            t={t("تحديث الإحصائيات")}
            c={C.mut}
            on={refreshStats}
            s={{
              minWidth: 0,
              maxWidth: 180,
              paddingVertical: 7,
              paddingHorizontal: 10,
            }}
          />
        </Row>
        <M
          t={t("تُحدَّث الإحصائيات تلقائيًا في نهاية كل يوم.")}
          s={{ fontSize: 10, marginTop: -4, marginBottom: 8 }}
        />
        <M
          t={t(
            "الرصيد التراكمي منفصل عن حركة الفترة. «لي» و«عليّ» لا يُدجان إلا في صافي المركز الاختياري.",
          )}
          s={{ marginTop: -4, marginBottom: 12 }}
        />

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
          <SideCard
            side="to"
            stats={report.to}
            active={side === "to"}
            onPress={() => setSide("to")}
            money={money}
            t={t}
          />
          <SideCard
            side="by"
            stats={report.by}
            active={side === "by"}
            onPress={() => setSide("by")}
            money={money}
            t={t}
          />
        </View>

        <Panel s={{ padding: 10 }}>
          <Row>
            <M t={t("صافي المركز")} s={{ fontWeight: "700" }} />
            <Money
              value={report.combined.net}
              color={colorOf(report.combined.net)}
              money={money}
              style={{ fontSize: 16 }}
            />
          </Row>
          <M
            t={t("لي {to} · عليّ {by} · حركة {volume}", {
              to: money(report.combined.to),
              by: money(report.combined.by),
              volume: money(report.combined.movement),
            })}
            s={{ fontSize: 10, marginTop: 3 }}
          />
        </Panel>

        <Row s={{ flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
          {[
            ["day", t("يومي")],
            ["week", t("أسبوعي")],
            ["month", t("شهري")],
            ["year", t("سنوي")],
          ].map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              active={period === key}
              on={() => setPeriod(key)}
              style={{ flexGrow: 1, flexBasis: 70 }}
            />
          ))}
        </Row>

        <Panel s={{ padding: 10, marginBottom: 10 }}>
          <Row>
            <Btn
              t={t("السابق")}
              c={C.mut}
              on={() => shift(-1)}
              s={{ minWidth: 0, maxWidth: 110, paddingVertical: 7 }}
            />
            <View style={{ flex: 1, minWidth: 0, alignItems: "center" }}>
              <Text
                numberOfLines={1}
                style={{ color: C.tx, fontWeight: "800", fontSize: 14 }}
              >
                {report.range.label}
              </Text>
              <M
                t={`${dateLabel(report.range.start)} — ${dateLabel(report.range.end)}`}
                s={{ fontSize: 10 }}
              />
            </View>
            <Btn
              t={t("التالي")}
              c={C.mut}
              on={() => shift(1)}
              disabled={!canNext}
              s={{ minWidth: 0, maxWidth: 110, paddingVertical: 7 }}
            />
          </Row>
        </Panel>

        <BalanceCard
          stats={stats}
          money={money}
          t={t}
          onDetails={() =>
            setDetail(
              period === "day"
                ? "daily"
                : period === "week"
                  ? "weekly"
                  : period === "month"
                    ? "monthly"
                    : "yearly",
            )
          }
        />

        <Section
          title={t("مؤشرات الفترة")}
          subtitle={t("المعدلات محسوبة على حركة الفترة، والرصيد محسوب حتى نهايتها.")}
          t={t}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <StatBox
              t={t}
              label={t("عدد العمليات")}
              value={String(stats.movement.operationCount)}
              hint={t("{d} دين · {p} دفعة", {
                d: stats.movement.newDebtCount,
                p: stats.movement.paymentCount,
              })}
            />
            <StatBox
              t={t}
              label={t("متوسط العملية")}
              value={money(stats.rates.avgOperation)}
            />
            <StatBox
              t={t}
              label={t("الوسيط")}
              value={money(stats.rates.medianOperation)}
            />
            <StatBox
              t={t}
              label={t("متوسط اليوم")}
              value={money(stats.rates.avgPerCalendarDay)}
              hint={t("{n} يوم تقويمي", { n: stats.rates.calendarDays })}
            />
            <StatBox
              t={t}
              label={t("متوسط اليوم النشط")}
              value={money(stats.rates.avgPerActiveDay)}
              hint={t("{n} يوم نشط", { n: stats.rates.activeDays })}
            />
            <StatBox
              t={t}
              label={t("نسبة النشاط")}
              value={pctText(stats.rates.activityRatio)}
              color={C.pri}
            />
            <StatBox
              t={t}
              label={t("معدل التحصيل")}
              value={pctText(stats.rates.collectionRate)}
              hint={t("من إجمالي المستحق خلال الفترة.")}
              color={G}
            />
            <StatBox
              t={t}
              label={t("معدل السداد")}
              value={pctText(stats.rates.settlementRate)}
              hint={t("قد يتجاوز 100% عند سداد ديون سابقة.")}
              color={G}
            />
          </View>
        </Section>

        <SeriesChart
          stats={stats}
          money={money}
          t={t}
          onDetails={() =>
            setDetail(
              period === "day"
                ? "daily"
                : period === "week"
                  ? "weekly"
                  : period === "month"
                    ? "monthly"
                    : "yearly",
            )
          }
        />

        <Matrix matrix={matrix} t={t} money={money} />

        <Section
          title={t("أعلى الزبائن")}
          subtitle={t("افتراضي 7، ويمكن اختيار حتى 30. يظهر صف «بقية الزبائن» دائماً.")}
          action={{
            label: t("عرض الكل"),
            on: () => setDetail("customers"),
          }}
          t={t}
        >
          <Row s={{ flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
            {[7, 10, 15, 20, 30].map((value) => (
              <Chip
                key={value}
                label={String(value)}
                active={topLimit === value}
                on={() => setTopLimit(value)}
                color={C.pri}
              />
            ))}
          </Row>
          <CustomerRows customers={stats.customers} money={money} t={t} />
        </Section>

        <Section
          title={t("فئات المبالغ والتكرار")}
          subtitle={t("توزيع العمليات على شرائح المبلغ، وتكرار التعامل لكل زبون.")}
          action={{
            label: t("عرض الكل"),
            on: () => setDetail("buckets"),
          }}
          t={t}
        >
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
            <View style={{ flexGrow: 1, flexBasis: 260, minWidth: 220 }}>
              <M t={t("فئات المبالغ")} s={{ fontWeight: "800", color: C.tx }} />
              <View style={{ marginTop: 7 }}>
                <BucketRows rows={stats.buckets} money={money} t={t} />
              </View>
            </View>
            <View style={{ flexGrow: 1, flexBasis: 260, minWidth: 220 }}>
              <M t={t("فئات التكرار")} s={{ fontWeight: "800", color: C.tx }} />
              <View style={{ marginTop: 7 }}>
                <BucketRows rows={stats.frequency} money={money} t={t} showFrequency />
              </View>
            </View>
          </View>
          <View style={{ marginTop: 6 }}>
            <M
              t={t("أكبر فئة: {value}", { value: money(maxAmount) })}
              s={{ fontSize: 9 }}
            />
          </View>
        </Section>

        <Section
          title={t("أعمار الديون والمتأخرات")}
          subtitle={t("الفئات 0–30 و31–60 و61–90 وأكثر من 90 يوماً، للرصيد المفتوح.")}
          action={{ label: t("عرض الكل"), on: () => setDetail("aging") }}
          t={t}
        >
          <AgingRows aging={stats.aging} money={money} t={t} />
        </Section>

        <Section
          title={t("أعلى العمليات")}
          subtitle={t("مرتبة حسب المبلغ، مع صف تجميعي لبقية العمليات.")}
          action={{ label: t("عرض الكل"), on: () => setDetail("transactions") }}
          t={t}
        >
          <TransactionRows
            transactions={stats.transactions}
            money={money}
            t={t}
            lang={lang}
          />
        </Section>

        <M
          t={t("آخر تحديث: {date}", { date: dateLabel(today) })}
          s={{ textAlign: "center", fontSize: 10, marginTop: 4, marginBottom: 20 }}
        />
      </ScrollView>
      {!!detail && detail !== "customers" && detail !== "buckets" && detail !== "aging" && detail !== "transactions" && (
        <DetailSheet
          kind={detail}
          stats={stats}
          money={money}
          t={t}
          onClose={() => setDetail(null)}
        />
      )}
      {detail === "customers" && (
        <Sheet onClose={() => setDetail(null)}>
          <H t={t("كل الزبائن")} />
          <ScrollView style={{ maxHeight: 420 }}>
            <CustomerRows
              customers={{
                top: stats.customers.all,
                rest: { count: 0 },
              }}
              money={money}
              t={t}
              showRest={false}
            />
          </ScrollView>
          <Btn t={t("إغلاق")} c={C.mut} on={() => setDetail(null)} s={{ marginTop: 10 }} />
        </Sheet>
      )}
      {detail === "buckets" && (
        <Sheet onClose={() => setDetail(null)}>
          <H t={t("فئات المبالغ والتكرار")} />
          <ScrollView style={{ maxHeight: 420 }}>
            <M t={t("فئات المبالغ")} s={{ fontWeight: "800", color: C.tx }} />
            <View style={{ marginTop: 7 }}>
              <BucketRows rows={stats.buckets} money={money} t={t} />
            </View>
            <M
              t={t("فئات التكرار")}
              s={{ fontWeight: "800", color: C.tx, marginTop: 14 }}
            />
            <View style={{ marginTop: 7 }}>
              <BucketRows rows={stats.frequency} money={money} t={t} showFrequency />
            </View>
          </ScrollView>
          <Btn t={t("إغلاق")} c={C.mut} on={() => setDetail(null)} s={{ marginTop: 10 }} />
        </Sheet>
      )}
      {detail === "aging" && (
        <Sheet onClose={() => setDetail(null)}>
          <H t={t("أعمار الديون والمتأخرات")} />
          <ScrollView style={{ maxHeight: 420 }}>
            <AgingRows aging={stats.aging} money={money} t={t} />
          </ScrollView>
          <Btn t={t("إغلاق")} c={C.mut} on={() => setDetail(null)} s={{ marginTop: 10 }} />
        </Sheet>
      )}
      {detail === "transactions" && (
        <Sheet onClose={() => setDetail(null)}>
          <H t={t("كل العمليات")} />
          <ScrollView style={{ maxHeight: 420 }}>
            <TransactionRows
              transactions={{
                top: stats.transactions.all,
                rest: { count: 0, amount: 0 },
              }}
              money={money}
              t={t}
              lang={lang}
            />
          </ScrollView>
          <Btn t={t("إغلاق")} c={C.mut} on={() => setDetail(null)} s={{ marginTop: 10 }} />
        </Sheet>
      )}
    </View>
  );
};
