import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { Btn, H, M, Panel, Row, Sheet } from "./components";
import { C, G, R, Text, dataColor } from "./theme";
import { Segmented } from "./Segmented";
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
import {
  StatBox,
  Chip,
  Section,
  MiniBar,
  Money,
  colorOf,
  pctText,
  round,
} from "./stats/primitives.js";
import {
  SideCard,
  BalanceCard,
  SeriesChart,
  Matrix,
  BucketRows,
  AgingRows,
  CustomerRows,
  TransactionRows,
} from "./stats/cards.js";
import { DetailSheet } from "./stats/DetailSheet.js";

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

        <Segmented
          items={[
            { key: "day", label: t("يومي") },
            { key: "week", label: t("أسبوعي") },
            { key: "month", label: t("شهري") },
            { key: "year", label: t("سنوي") },
          ]}
          value={period}
          onChange={setPeriod}
          size="lg"
          style={{ marginBottom: 10 }}
        />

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
              color={C.info}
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
