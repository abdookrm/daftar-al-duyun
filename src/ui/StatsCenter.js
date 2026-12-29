import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ScrollView, Share, TouchableOpacity as T, View } from "react-native";
import { Btn, H, M, Panel, Row, Sheet } from "./components";
import {
  C,
  DirContext,
  rowDirectionOfLang,
  G,
  R,
  Text,
  textAlignEndOfLang,
  textAlignOfLang,
} from "./theme";
import { Segmented } from "./Segmented";
import { addDaysKey, addMonthsKey, buildAnalytics } from "../analytics-core.js";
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
  Money,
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
import {
  WaterfallCard,
  ConcentrationCard,
  HeatmapCard,
  ExecutiveBriefCard,
  ClosureCard,
  LiquidityCard,
} from "./AnalyticsCard.js";
import { DetailSheet } from "./stats/DetailSheet.js";
import { localeOf } from "../i18n.js";
import { showAlert } from "./dialogs";
import {
  ProgressivePlaceholder,
  scheduleIdle,
  useProgressiveReveal,
} from "./progressive.js";

const STAGES = [
  "side",
  "period",
  "rates",
  "series",
  "insights",
  "matrix",
  "customers",
  "buckets",
  "aging",
  "transactions",
];
const BASE_INCLUDE = {
  series: true,
  customers: true,
  buckets: false,
  aging: false,
  transactions: false,
};
const CUSTOMER_INCLUDE = {
  series: false,
  customers: true,
  buckets: false,
  aging: false,
  transactions: false,
};
const BUCKET_INCLUDE = {
  series: false,
  customers: false,
  buckets: true,
  aging: false,
  transactions: false,
};
const AGING_INCLUDE = {
  series: false,
  customers: false,
  buckets: false,
  aging: true,
  transactions: false,
};
const TRANSACTION_INCLUDE = {
  series: false,
  customers: false,
  buckets: false,
  aging: false,
  transactions: true,
};
const INSIGHT_INCLUDE = {
  series: false,
  customers: true,
  buckets: false,
  aging: false,
  transactions: false,
  heatmap: true,
};
const WINDOW_INCLUDE = {
  series: false,
  customers: false,
  buckets: false,
  aging: false,
  transactions: false,
};
const MATRIX_INCLUDE = WINDOW_INCLUDE;
const WINDOW_DETAILS = ["daily", "weekly", "monthly", "yearly"];

export const StatsCenter = ({
  state,
  t,
  lang,
  money,
  dataSignature = "",
  parallel,
  onOpenContact,
  liquidity = 0,
  onLiquidityChange,
  openWhatsApp,
  embedded = false,
}) => {
  const today = localDateKey();
  const [side, setSide] = useState("to");
  const [period, setPeriod] = useState("month");
  const [anchor, setAnchor] = useState(today);
  const [topLimit, setTopLimit] = useState(7);
  const [detail, setDetail] = useState(null);
  const [agingBucket, setAgingBucket] = useState(null);
  const [stagnantOpen, setStagnantOpen] = useState(false);
  const [liquidityOpen, setLiquidityOpen] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [lastRefresh, setLastRefresh] = useState(() => Date.now());
  const signature = useMemo(
    () =>
      analyticsSignature(
        dataSignature || `${state?.ts || 0}:${state?.nid || 0}`,
      ),
    [dataSignature, state?.ts, state?.nid],
  );

  const [report, setReport] = useState(null);
  const [sections, setSections] = useState({});
  const [insights, setInsights] = useState(null);
  const [matrix, setMatrix] = useState(null);
  const [windows, setWindows] = useState({});
  const pending = useRef({});
  const buildKey = `${signature}:${period}:${anchor}:${lang}:${topLimit}:${today}:${refreshToken}`;
  const stageReady = useCallback(
    (index) => {
      const key = STAGES[index];
      if (!report || !key) return false;
      if (key === "insights") return !!insights;
      if (key === "matrix") return !!matrix?.values && matrix.side === side;
      if (key === "customers") return !!sections.customers;
      if (key === "buckets") return !!sections.buckets;
      if (key === "aging") return !!sections.aging;
      if (key === "transactions") return !!sections.transactions;
      return true;
    },
    [report, insights, matrix, sections, side],
  );
  const visible = useProgressiveReveal(STAGES.length, {
    resetKey: buildKey,
    canAdvance: stageReady,
  });
  const reached = Object.fromEntries(
    STAGES.map((key, index) => [key, visible > index]),
  );
  const nextKey = STAGES[visible];

  const readStage = (
    scope,
    include,
    includeWindows = false,
    periodValue = period,
  ) =>
    getCachedAnalytics(
      signature,
      {
        period: periodValue,
        anchor,
        lang,
        topLimit,
        today,
        includeWindows,
        scope,
      },
      () =>
        buildAnalytics(state, {
          period: periodValue,
          anchor,
          lang,
          topLimit,
          today,
          includeWindows,
          include,
        }),
    );

  useEffect(() => {
    setReport(null);
    setSections({});
    setInsights(null);
    setMatrix(null);
    setWindows({});
    pending.current = {};
    return scheduleIdle(() => {
      setReport(readStage("base", BASE_INCLUDE, false));
    });
  }, [buildKey]);

  useEffect(() => {
    if (
      !report ||
      nextKey !== "insights" ||
      insights ||
      pending.current.insights
    )
      return undefined;
    pending.current.insights = true;
    return scheduleIdle(() => {
      const next = readStage("insights", INSIGHT_INCLUDE, false);
      setInsights({ to: next.to, by: next.by, all: next.heatmapAll });
      setSections((value) => ({
        ...value,
        customers: { to: next.to.customers, by: next.by.customers },
      }));
      pending.current.insights = false;
    });
  }, [report, nextKey, insights, buildKey]);

  useEffect(() => {
    setMatrix((value) => (value && value.side !== side ? null : value));
  }, [side]);

  useEffect(() => {
    if (
      !report ||
      (nextKey !== "matrix" && !reached.matrix) ||
      matrix?.side === side ||
      pending.current.matrix
    )
      return undefined;
    pending.current.matrix = true;
    const requestedSide = side;
    return scheduleIdle(() => {
      const values = {};
      for (const value of ["day", "week", "month", "year"])
        values[value] = readStage(
          `matrix-${value}`,
          MATRIX_INCLUDE,
          false,
          value,
        )[requestedSide];
      setMatrix({ side: requestedSide, values });
      pending.current.matrix = false;
    });
  }, [report, nextKey, reached.matrix, matrix?.side, side, buildKey]);

  useEffect(() => {
    if (
      !report ||
      nextKey !== "customers" ||
      sections.customers ||
      pending.current.customers
    )
      return undefined;
    pending.current.customers = true;
    return scheduleIdle(() => {
      const next = readStage("customers", CUSTOMER_INCLUDE, false);
      setSections((value) => ({
        ...value,
        customers: { to: next.to.customers, by: next.by.customers },
      }));
      pending.current.customers = false;
    });
  }, [report, nextKey, sections.customers, buildKey]);

  useEffect(() => {
    if (
      !report ||
      nextKey !== "buckets" ||
      sections.buckets ||
      pending.current.buckets
    )
      return undefined;
    pending.current.buckets = true;
    return scheduleIdle(() => {
      const next = readStage("buckets", BUCKET_INCLUDE, false);
      setSections((value) => ({
        ...value,
        buckets: {
          to: { buckets: next.to.buckets, frequency: next.to.frequency },
          by: { buckets: next.by.buckets, frequency: next.by.frequency },
        },
      }));
      pending.current.buckets = false;
    });
  }, [report, nextKey, sections.buckets, buildKey]);

  useEffect(() => {
    if (
      !report ||
      nextKey !== "aging" ||
      sections.aging ||
      pending.current.aging
    )
      return undefined;
    pending.current.aging = true;
    return scheduleIdle(() => {
      const next = readStage("aging", AGING_INCLUDE, false);
      setSections((value) => ({
        ...value,
        aging: { to: next.to.aging, by: next.by.aging },
      }));
      pending.current.aging = false;
    });
  }, [report, nextKey, sections.aging, buildKey]);

  useEffect(() => {
    if (
      !report ||
      nextKey !== "transactions" ||
      sections.transactions ||
      pending.current.transactions
    )
      return undefined;
    pending.current.transactions = true;
    return scheduleIdle(() => {
      const next = readStage("transactions", TRANSACTION_INCLUDE, false);
      setSections((value) => ({
        ...value,
        transactions: {
          to: next.to.transactions,
          by: next.by.transactions,
        },
      }));
      pending.current.transactions = false;
    });
  }, [report, nextKey, sections.transactions, buildKey]);

  const windowDetail = WINDOW_DETAILS.includes(detail);
  useEffect(() => {
    if (!report || !windowDetail || windows[side] || pending.current.windows)
      return undefined;
    pending.current.windows = true;
    const requestedSide = side;
    return scheduleIdle(() => {
      const next = readStage("windows", WINDOW_INCLUDE, true);
      setWindows((value) => ({
        ...value,
        [requestedSide]: next[requestedSide].windows,
      }));
      pending.current.windows = false;
    });
  }, [report, windowDetail, side, windows, buildKey]);

  useEffect(() => {
    const next = new Date();
    next.setHours(24, 0, 0, 0);
    const timer = setTimeout(
      () => {
        setRefreshToken((value) => value + 1);
        setLastRefresh(Date.now());
      },
      Math.max(1000, next.getTime() - Date.now()),
    );
    return () => clearTimeout(timer);
  }, []);

  const refreshStats = () => {
    clearAnalyticsCache();
    setRefreshToken((value) => value + 1);
    setLastRefresh(Date.now());
  };
  const shareSummary = async () => {
    if (!report) return;
    const current = report[side];
    const lines = [
      t("ملخص دفتر الديون"),
      t("لي: {value}", { value: money(report.combined.to) }),
      t("عليّ: {value}", { value: money(report.combined.by) }),
      t("الفرق بين السجلين: {value}", {
        value: money(report.combined.net),
      }),
      t("الفترة: {label}", { label: report.range.label }),
      t("ديون جديدة: {value} ({n})", {
        value: money(current.movement.newDebts),
        n: current.movement.newDebtCount,
      }),
      t("ديون معدومة: {value} ({n})", {
        value: money(current.movement.writtenOffDebts),
        n: current.movement.writtenOffCount,
      }),
      t("مدفوعات: {value} ({n})", {
        value: money(current.movement.paymentReductions),
        n: current.movement.paymentCount,
      }),
      t("معدل التحصيل: {pct}", {
        pct: pctText(current.rates.collectionRate),
      }),
      t("معدل السداد: {pct}", {
        pct: pctText(current.rates.settlementRate),
      }),
    ];
    try {
      await Share.share({ message: lines.join("\n") });
    } catch (error) {
      showAlert(t("تعذّرت مشاركة الملخص."), String(error?.message || error));
    }
  };
  const mergeSide = (value) => {
    if (!value) return null;
    let merged = value;
    if (sections.customers?.[value.side])
      merged = { ...merged, customers: sections.customers[value.side] };
    if (sections.buckets?.[value.side])
      merged = { ...merged, ...sections.buckets[value.side] };
    if (sections.aging?.[value.side])
      merged = { ...merged, aging: sections.aging[value.side] };
    if (sections.transactions?.[value.side])
      merged = { ...merged, transactions: sections.transactions[value.side] };
    if (insights?.[value.side]) {
      merged = {
        ...merged,
        concentration: insights[value.side].concentration,
        heatmap: insights[value.side].heatmap,
      };
    }
    if (windows[value.side])
      merged = { ...merged, windows: windows[value.side] };
    return merged;
  };
  const reportView = report
    ? { ...report, to: mergeSide(report.to), by: mergeSide(report.by) }
    : null;
  const stats = reportView?.[side] || null;
  const rtl = useContext(DirContext) === "rtl";
  const currency = String(state?.settings?.currency || "").toUpperCase();
  const balanceTotal = report ? report.combined.to + report.combined.by : 0;
  const toShare = balanceTotal
    ? round((report.combined.to / balanceTotal) * 100)
    : 0;
  const byShare = balanceTotal ? round(100 - toShare) : 0;
  const shift = (delta) => {
    if (period === "day") setAnchor((value) => addDaysKey(value, delta));
    else if (period === "week")
      setAnchor((value) => addDaysKey(value, delta * 7));
    else if (period === "year")
      setAnchor((value) => addMonthsKey(value, delta * 12));
    else setAnchor((value) => addMonthsKey(value, delta));
  };
  const canNext = anchor < today;
  const maxAmount = Math.max(
    1,
    ...(stats?.buckets || []).map((bucket) => bucket.total),
  );
  const Container = embedded ? View : ScrollView;
  const containerProps = embedded
    ? { style: { padding: 0 } }
    : { contentContainerStyle: { padding: 16 } };
  return (
    <View style={{ flex: 1 }}>
      <Container {...containerProps}>
        <H t={t("مركز الإحصائيات")} />
        <View style={{ gap: 8, marginTop: -4, marginBottom: 8 }}>
          <M
            t={t("آخر تحديث: {time}", {
              time: new Date(lastRefresh).toLocaleTimeString(localeOf(lang)),
            })}
            s={{ fontSize: 12 }}
          />
          <Row s={{ gap: 8 }}>
            <Btn
              t={t("مشاركة الملخص")}
              c={C.pri}
              on={shareSummary}
              disabled={!report}
              s={{
                minWidth: 0,
                maxWidth: 160,
                paddingVertical: 8,
                paddingHorizontal: 12,
              }}
            />
            <Btn
              t={t("تحديث الإحصائيات")}
              c={C.mut}
              on={refreshStats}
              s={{
                minWidth: 0,
                maxWidth: 180,
                paddingVertical: 8,
                paddingHorizontal: 12,
              }}
            />
          </Row>
        </View>
        <M
          t={t("تُحدَّث الإحصائيات تلقائيًا في نهاية كل يوم.")}
          s={{ fontSize: 12, marginTop: -4, marginBottom: 8 }}
        />
        <M
          t={t(
            "الرصيد التراكمي منفصل عن حركة الفترة. «لي» و«عليّ» سجلان مستقلان ولا يُدجان في أي بطاقة.",
          )}
          s={{ marginTop: -4, marginBottom: 12 }}
        />

        {!report && <ProgressivePlaceholder t={t} />}

        {report && reached.side && (
          <>
            <View
              style={{
                flexDirection: rowDirectionOfLang(rtl),
                gap: 8,
                marginBottom: 12,
              }}
            >
              <SideCard
                side="to"
                stats={report.to}
                active={side === "to"}
                onPress={() => setSide("to")}
                money={money}
                t={t}
                parallel={parallel}
              />
              <SideCard
                side="by"
                stats={report.by}
                active={side === "by"}
                onPress={() => setSide("by")}
                money={money}
                t={t}
                parallel={parallel}
              />
            </View>

            <LiquidityCard
              combined={report.combined}
              liquidity={liquidity}
              onChange={onLiquidityChange}
              money={money}
              t={t}
              open={liquidityOpen}
              onToggle={() => setLiquidityOpen((value) => !value)}
            />
            <ExecutiveBriefCard
              brief={stats?.brief}
              side={side}
              money={money}
              t={t}
              onOpenStagnant={() => setStagnantOpen(true)}
            />
            <ClosureCard closure={stats?.closure} t={t} />

            <Panel s={{ padding: 12 }}>
              <Row>
                <M t={t("الفرق بين السجلين")} s={{ fontWeight: "700" }} />
                <Money
                  value={report.combined.net}
                  color={C.tx}
                  money={money}
                  style={{ fontSize: 17 }}
                />
              </Row>
              {!!parallel?.enabled && (
                <M
                  t={parallel.text(report.combined.net)}
                  s={{ fontSize: 12, marginTop: 4 }}
                />
              )}
              <M
                t={t("لي {to} · عليّ {by} · حركة {volume}", {
                  to: money(report.combined.to),
                  by: money(report.combined.by),
                  volume: money(report.combined.movement),
                })}
                s={{ fontSize: 12, marginTop: 4 }}
              />
              <M
                t={t("فرق محاسبي بين السجلين، وليس عجزاً مالياً.")}
                s={{ fontSize: 12, marginTop: 4 }}
              />
            </Panel>

            <Panel s={{ padding: 12, marginBottom: 12 }}>
              <Row>
                <M t={t("توزيع الأرصدة")} s={{ fontWeight: "700" }} />
                <M
                  t={t("لي {to}% · عليّ {by}%", {
                    to: toShare,
                    by: byShare,
                  })}
                  s={{ fontSize: 12 }}
                />
              </Row>
              <View
                style={{
                  height: 9,
                  borderRadius: 4,
                  overflow: "hidden",
                  backgroundColor: C.soft,
                  marginTop: 8,
                  flexDirection: rowDirectionOfLang(rtl),
                }}
              >
                <View style={{ width: `${toShare}%`, backgroundColor: G }} />
                <View style={{ flex: 1, backgroundColor: R }} />
              </View>
              <View
                style={{
                  flexDirection: rowDirectionOfLang(rtl),
                  alignItems: "flex-start",
                  gap: 8,
                  marginTop: 8,
                }}
              >
                <View style={{ flex: 1 }}>
                  <M
                    t={t("لي {value}", { value: money(report.combined.to) })}
                    s={{
                      fontSize: 12,
                      color: G,
                      textAlign: textAlignOfLang(rtl),
                    }}
                  />
                  {!!parallel?.enabled && (
                    <M
                      t={parallel.text(report.combined.to)}
                      s={{
                        fontSize: 12,
                        color: C.mut,
                        marginTop: 4,
                        textAlign: textAlignOfLang(rtl),
                      }}
                    />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <M
                    t={t("عليّ {value}", { value: money(report.combined.by) })}
                    s={{
                      fontSize: 12,
                      color: R,
                      textAlign: textAlignEndOfLang(rtl),
                    }}
                  />
                  {!!parallel?.enabled && (
                    <M
                      t={parallel.text(report.combined.by)}
                      s={{
                        fontSize: 12,
                        color: C.mut,
                        marginTop: 4,
                        textAlign: textAlignEndOfLang(rtl),
                      }}
                    />
                  )}
                </View>
              </View>
            </Panel>
          </>
        )}

        {report && reached.period && (
          <>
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
              style={{ marginBottom: 12 }}
            />

            <Panel s={{ padding: 12, marginBottom: 12 }}>
              <Row>
                <Btn
                  t={t("السابق")}
                  c={C.mut}
                  on={() => shift(-1)}
                  s={{ minWidth: 0, maxWidth: 110, paddingVertical: 8 }}
                />
                <View style={{ flex: 1, minWidth: 0, alignItems: "center" }}>
                  <Text
                    numberOfLines={1}
                    style={{ color: C.tx, fontWeight: "800", fontSize: 13 }}
                  >
                    {report.range.label}
                  </Text>
                  <M
                    t={`${dateLabel(report.range.start)} — ${dateLabel(report.range.end)}`}
                    s={{ fontSize: 12 }}
                  />
                </View>
                <Btn
                  t={t("التالي")}
                  c={C.mut}
                  on={() => shift(1)}
                  disabled={!canNext}
                  s={{ minWidth: 0, maxWidth: 110, paddingVertical: 8 }}
                />
              </Row>
            </Panel>

            <BalanceCard
              stats={stats}
              money={money}
              t={t}
              parallel={parallel}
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
              title={t("حركة الديون")}
              subtitle={t("الديون الجديدة والمعدومة خلال الفترة المختارة.")}
              t={t}
            >
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <StatBox
                  t={t}
                  label={t("ديون جديدة")}
                  value={money(stats.movement.newDebts)}
                  hint={t("{n} دين", { n: stats.movement.newDebtCount })}
                />
                <StatBox
                  t={t}
                  label={t("ديون معدومة خلال الفترة")}
                  value={money(stats.movement.writtenOffDebts)}
                  hint={t("{n} دين", { n: stats.movement.writtenOffCount })}
                  color={R}
                />
                <StatBox
                  t={t}
                  label={t("ديون بمبلغ صفر")}
                  value={String(stats.movement.zeroDebtCount)}
                  hint={t("لا تدخل في الإجماليات")}
                  color={C.mut}
                />
              </View>
            </Section>
          </>
        )}

        {report && reached.rates && (
          <Section
            title={t("مؤشرات الفترة")}
            subtitle={t(
              "المعدلات محسوبة على حركة الفترة، والرصيد محسوب حتى نهايتها.",
            )}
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
                badge={stats.compare?.rates?.avgPerCalendarDay}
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
                color={C.priText}
              />
              <StatBox
                t={t}
                label={t("معدل التحصيل")}
                value={pctText(stats.rates.collectionRate)}
                hint={t("من إجمالي المستحق خلال الفترة.")}
                badge={stats.compare?.rates?.collectionRate}
                color={C.infoText}
                info={{
                  title: t("معدل التحصيل"),
                  text: t(
                    "نسبة المدفوعات إلى إجمالي المستحق (رصيد البداية + الديون الجديدة).",
                  ),
                }}
              />
              <StatBox
                t={t}
                label={t("معدل السداد")}
                value={pctText(stats.rates.settlementRate)}
                hint={t("قد يتجاوز 100% عند سداد ديون سابقة.")}
                color={G}
                info={{
                  title: t("معدل السداد"),
                  text: t("نسبة المدفوعات إلى ديون الفترة الجديدة فقط."),
                }}
              />
            </View>
          </Section>
        )}

        {report && reached.series && (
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
        )}

        {report && reached.insights && !insights && (
          <ProgressivePlaceholder t={t} />
        )}
        {report && reached.insights && insights && (
          <>
            <WaterfallCard
              stats={stats}
              money={money}
              t={t}
              currency={currency}
            />
            <ConcentrationCard stats={stats} money={money} t={t} />
            <HeatmapCard
              heatmap={{
                to: insights.to.heatmap,
                by: insights.by.heatmap,
                all: insights.all,
              }}
              side={side}
              money={money}
              t={t}
              lang={lang}
            />
          </>
        )}

        {report &&
          reached.matrix &&
          (matrix?.values ? (
            <Matrix matrix={matrix.values} t={t} money={money} />
          ) : (
            <ProgressivePlaceholder t={t} />
          ))}

        {report && reached.customers && !sections.customers && (
          <ProgressivePlaceholder t={t} />
        )}
        {report && reached.customers && sections.customers && (
          <Section
            title={t("أعلى الزبائن")}
            subtitle={t(
              "افتراضي 7، ويمكن اختيار حتى 30. يظهر صف «بقية الزبائن» دائماً.",
            )}
            action={{
              label: t("عرض الكل"),
              on: () => setDetail("customers"),
            }}
            t={t}
          >
            <Row s={{ flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              {[7, 10, 15, 20, 30].map((value) => (
                <Chip
                  key={value}
                  label={String(value)}
                  active={topLimit === value}
                  on={() => setTopLimit(value)}
                  color={C.priText}
                />
              ))}
            </Row>
            <CustomerRows customers={stats.customers} money={money} t={t} />
          </Section>
        )}

        {report && reached.buckets && !sections.buckets && (
          <ProgressivePlaceholder t={t} />
        )}
        {report && reached.buckets && sections.buckets && (
          <Section
            title={t("فئات المبالغ والتكرار")}
            subtitle={t(
              "توزيع العمليات على شرائح المبلغ، وتكرار التعامل لكل زبون.",
            )}
            action={{
              label: t("عرض الكل"),
              on: () => setDetail("buckets"),
            }}
            t={t}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
              <View style={{ flexGrow: 1, flexBasis: 260, minWidth: 220 }}>
                <M
                  t={t("فئات المبالغ")}
                  s={{ fontWeight: "800", color: C.tx }}
                />
                <View style={{ marginTop: 8 }}>
                  <BucketRows
                    rows={stats.buckets}
                    money={money}
                    t={t}
                    lang={lang}
                  />
                </View>
              </View>
              <View style={{ flexGrow: 1, flexBasis: 260, minWidth: 220 }}>
                <M
                  t={t("فئات التكرار")}
                  s={{ fontWeight: "800", color: C.tx }}
                />
                <View style={{ marginTop: 8 }}>
                  <BucketRows
                    rows={stats.frequency}
                    money={money}
                    t={t}
                    lang={lang}
                    showFrequency
                  />
                </View>
              </View>
            </View>
            <View style={{ marginTop: 8 }}>
              <M
                t={t("أكبر فئة: {value}", { value: money(maxAmount) })}
                s={{ fontSize: 12 }}
              />
            </View>
          </Section>
        )}

        {report && reached.aging && !sections.aging && (
          <ProgressivePlaceholder t={t} />
        )}
        {report && reached.aging && sections.aging && (
          <Section
            title={t("أعمار الديون والمتأخرات")}
            subtitle={t(
              "الفئات 0–30 و31–60 و61–90 وأكثر من 90 يوماً، للرصيد المفتوح.",
            )}
            action={{ label: t("عرض الكل"), on: () => setDetail("aging") }}
            t={t}
          >
            <AgingRows
              aging={stats.aging}
              money={money}
              t={t}
              onSelect={(row) => setAgingBucket(row.id)}
            />
          </Section>
        )}

        {report && reached.transactions && !sections.transactions && (
          <ProgressivePlaceholder t={t} />
        )}
        {report && reached.transactions && sections.transactions && (
          <Section
            title={t("أعلى العمليات")}
            subtitle={t("مرتبة حسب المبلغ، مع صف تجميعي لبقية العمليات.")}
            action={{
              label: t("عرض الكل"),
              on: () => setDetail("transactions"),
            }}
            t={t}
          >
            <TransactionRows
              transactions={stats.transactions}
              money={money}
              t={t}
              lang={lang}
            />
          </Section>
        )}
        {report && visible < STAGES.length && <ProgressivePlaceholder t={t} />}
        {report && (
          <M
            t={t("آخر تحديث: {date}", { date: dateLabel(today) })}
            s={{
              textAlign: "center",
              fontSize: 12,
              marginTop: 4,
              marginBottom: 20,
            }}
          />
        )}
      </Container>
      {!!stats &&
        !!detail &&
        detail !== "customers" &&
        detail !== "buckets" &&
        detail !== "aging" &&
        detail !== "transactions" && (
          <DetailSheet
            kind={detail}
            stats={stats}
            money={money}
            t={t}
            onClose={() => setDetail(null)}
          />
        )}
      {!!stats && detail === "customers" && (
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
          <Btn
            t={t("إغلاق")}
            c={C.mut}
            on={() => setDetail(null)}
            s={{ marginTop: 12 }}
          />
        </Sheet>
      )}
      {!!stats && detail === "buckets" && (
        <Sheet onClose={() => setDetail(null)}>
          <H t={t("فئات المبالغ والتكرار")} />
          <ScrollView style={{ maxHeight: 420 }}>
            <M t={t("فئات المبالغ")} s={{ fontWeight: "800", color: C.tx }} />
            <View style={{ marginTop: 8 }}>
              <BucketRows
                rows={stats.buckets}
                money={money}
                t={t}
                lang={lang}
              />
            </View>
            <M
              t={t("فئات التكرار")}
              s={{ fontWeight: "800", color: C.tx, marginTop: 16 }}
            />
            <View style={{ marginTop: 8 }}>
              <BucketRows
                rows={stats.frequency}
                money={money}
                t={t}
                lang={lang}
                showFrequency
              />
            </View>
          </ScrollView>
          <Btn
            t={t("إغلاق")}
            c={C.mut}
            on={() => setDetail(null)}
            s={{ marginTop: 12 }}
          />
        </Sheet>
      )}
      {!!stats && detail === "aging" && (
        <Sheet onClose={() => setDetail(null)}>
          <H t={t("أعمار الديون والمتأخرات")} />
          <ScrollView style={{ maxHeight: 420 }}>
            <AgingRows aging={stats.aging} money={money} t={t} />
          </ScrollView>
          <Btn
            t={t("إغلاق")}
            c={C.mut}
            on={() => setDetail(null)}
            s={{ marginTop: 12 }}
          />
        </Sheet>
      )}
      {!!stats &&
        !!agingBucket &&
        (() => {
          const bucket = stats.aging.rows.find((row) => row.id === agingBucket);
          if (!bucket) return null;
          return (
            <Sheet onClose={() => setAgingBucket(null)}>
              <H t={t(bucket.label.ar)} />
              <M
                t={t("{n} دين · {c} زبون · {pct}", {
                  n: bucket.count,
                  c: bucket.customers,
                  pct: pctText(bucket.share),
                })}
                s={{ marginBottom: 8 }}
              />
              <ScrollView style={{ maxHeight: 420 }}>
                {(bucket.items || []).map((item) => (
                  <T
                    key={`${bucket.id}-${item.debtId}`}
                    onPress={() => {
                      if (!onOpenContact || item.customerId == null) return;
                      setAgingBucket(null);
                      onOpenContact(item.customerId);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={t("فتح بطاقة الزبون")}
                    style={{
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderColor: C.divider,
                    }}
                  >
                    <Row>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            color: C.tx,
                            fontWeight: "700",
                            fontSize: 13,
                          }}
                        >
                          {item.customer || t("زبون محذوف")}
                        </Text>
                        <M
                          t={
                            item.description
                              ? item.description
                              : t("حساب بدون وصف")
                          }
                          s={{ fontSize: 12 }}
                        />
                        {!!item.due && (
                          <M
                            t={t("الاستحقاق: {date}", {
                              date: dateLabel(item.due),
                            })}
                            s={{ fontSize: 12 }}
                          />
                        )}
                      </View>
                      <View style={{ alignItems: "flex-end", marginStart: 8 }}>
                        <Text
                          style={{
                            color: C.tx,
                            fontWeight: "800",
                            fontSize: 13,
                          }}
                        >
                          {money(item.amount)}
                        </Text>
                        {!!onOpenContact && (
                          <M
                            t={t("فتح بطاقة الزبون")}
                            s={{ fontSize: 12, color: C.priText }}
                          />
                        )}
                      </View>
                    </Row>
                  </T>
                ))}
                {!(bucket.items || []).length && (
                  <M t={t("لا توجد ديون مفتوحة في هذه الفئة.")} />
                )}
              </ScrollView>
              <Btn
                t={t("إغلاق")}
                c={C.mut}
                on={() => setAgingBucket(null)}
                s={{ marginTop: 12 }}
              />
            </Sheet>
          );
        })()}
      {!!stats && detail === "transactions" && (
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
          <Btn
            t={t("إغلاق")}
            c={C.mut}
            on={() => setDetail(null)}
            s={{ marginTop: 12 }}
          />
        </Sheet>
      )}
      {!!stats?.brief && stagnantOpen && (
        <Sheet onClose={() => setStagnantOpen(false)}>
          <H t={t("الحسابات الراكدة")} />
          <M
            t={t("{n} حساب · {amount} دون حركة منذ أكثر من 30 يوماً.", {
              n: stats.brief.stagnantCount,
              amount: money(stats.brief.stagnantAmount),
            })}
            s={{ marginBottom: 8 }}
          />
          <ScrollView style={{ maxHeight: 420 }}>
            {stats.brief.stagnantCustomers.map((row) => (
              <Row
                key={`stagnant-${row.id}`}
                s={{
                  paddingVertical: 8,
                  borderTopWidth: 1,
                  borderColor: C.divider,
                  alignItems: "center",
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={{ color: C.tx, fontWeight: "700", fontSize: 13 }}
                  >
                    {row.name || t("زبون محذوف")}
                  </Text>
                  <M
                    t={t("آخر حركة: {date} · الرصيد: {balance}", {
                      date: row.lastActivity
                        ? dateLabel(row.lastActivity)
                        : t("غير متاح"),
                      balance: money(row.balance),
                    })}
                    s={{ fontSize: 12 }}
                  />
                </View>
                <Btn
                  t={t("واتساب")}
                  c="#25D366"
                  on={() => openWhatsApp?.(row.phone)}
                  disabled={!row.phone || !openWhatsApp}
                  s={{
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    minHeight: 34,
                  }}
                />
              </Row>
            ))}
          </ScrollView>
          <Btn
            t={t("إغلاق")}
            c={C.mut}
            on={() => setStagnantOpen(false)}
            s={{ marginTop: 12 }}
          />
        </Sheet>
      )}
    </View>
  );
};
