import { C, G, R, SPACE, Text, TYPE } from "../ui/theme";
import { Card, H, M, Panel, Row } from "../ui/components";
import { ParallelAmount } from "../ui/LiveStats";
import { ChartPager } from "../ui/Charts";
import { ReportsCard } from "../ui/ReportsCard";
import { ScrollView, TouchableOpacity as T, View } from "react-native";
import { col } from "../ui/helpers";
import { dateLabel } from "../format";
import {
  ProgressivePlaceholder,
  useProgressiveReveal,
} from "../ui/progressive";

export const HomeScreen = ({ ctx, embedded = false }) => {
  const {
    S,
    ShareBar,
    by,
    chartPages,
    chartWidth,
    cn,
    currency,
    dueAlerts,
    dueText,
    homeActive,
    lang,
    ledgerTotals,
    money,
    outstandingBy,
    outstandingTo,
    parallel,
    rowDirection,
    setSub,
    setSummaryOpen,
    setSummaryView,
    sg,
    t,
    to,
    windowWidth,
  } = ctx;
  const stages = [
    "balance",
    ...(dueAlerts.length ? ["alerts"] : []),
    "chart",
    "volume",
    "reports",
  ];
  const visible = useProgressiveReveal(stages.length, {
    initial: 1,
    resetKey: `${S?.ts || 0}:${S?.nid || 0}:${homeActive}`,
  });
  const show = (key) => visible > stages.indexOf(key);
  const Container = embedded ? View : ScrollView;
  const containerProps = embedded
    ? { style: { padding: 0 } }
    : { contentContainerStyle: { padding: 16 } };
  return homeActive ? (
    <View style={{ flex: 1 }}>
      <Container {...containerProps}>
        <H t={t("ملخص الديون")} />
        <Card s={{ marginBottom: SPACE.md }}>
          <Text
            style={{ color: C.mut, fontSize: TYPE.caption, fontWeight: "700" }}
          >
            {t("الفرق بين السجلين")}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              fontSize: windowWidth < 480 ? TYPE.display : TYPE.hero,
              fontWeight: "800",
              color: C.tx,
              marginTop: SPACE.xs,
              fontVariant: ["tabular-nums"],
              textAlign: "start",
            }}
          >
            {money(to - by)}
          </Text>
          {!!parallel?.enabled && (
            <ParallelAmount text={parallel.text(to - by)} size={TYPE.caption} />
          )}
          <M
            t={t("فرق محاسبي بين المتبقي لي والمتبقي عليّ، وليس عجزاً.")}
            s={{ fontSize: TYPE.caption, marginTop: SPACE.xs }}
          />
          <View
            style={{
              height: 1,
              backgroundColor: C.divider,
              marginVertical: SPACE.md,
            }}
          />
          <Row s={{ gap: SPACE.lg, alignItems: "flex-start" }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <M t={t("المتبقي لي")} s={{ fontSize: TYPE.caption }} />
              <Text
                numberOfLines={1}
                style={{
                  color: G,
                  fontWeight: "800",
                  fontSize: windowWidth < 600 ? TYPE.sub : TYPE.title,
                  marginTop: SPACE.xs,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(to)}
              </Text>
              {!!parallel?.enabled && (
                <ParallelAmount text={parallel.text(to)} size={TYPE.caption} />
              )}
              <ShareBar
                ratio={outstandingTo}
                color={G}
                s={{ marginTop: SPACE.sm }}
              />
            </View>
            <View
              style={{
                width: 1,
                alignSelf: "stretch",
                backgroundColor: C.divider,
              }}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <M t={t("المتبقي عليّ")} s={{ fontSize: TYPE.caption }} />
              <Text
                numberOfLines={1}
                style={{
                  color: R,
                  fontWeight: "800",
                  fontSize: windowWidth < 600 ? TYPE.sub : TYPE.title,
                  marginTop: SPACE.xs,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(by)}
              </Text>
              {!!parallel?.enabled && (
                <ParallelAmount text={parallel.text(by)} size={TYPE.caption} />
              )}
              <ShareBar
                ratio={outstandingBy}
                color={R}
                s={{ marginTop: SPACE.sm }}
              />
            </View>
          </Row>
        </Card>

        {show("alerts") && dueAlerts.length > 0 && (
          <Panel s={{ marginTop: 12, borderColor: C.divider }}>
            <Row>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("تنبيهات الاستحقاق")}
              </Text>
              <M t={t("{n} استحقاق", { n: dueAlerts.length })} />
            </Row>
            {dueAlerts.map(({ d, days, last }) => (
              <T
                key={d.id}
                onPress={() => {
                  setSummaryOpen(false);
                  setSummaryView("summary");
                  setSub({ k: "debt", id: d.id });
                }}
                style={{
                  paddingVertical: 8,
                  borderTopWidth: 1,
                  borderColor: C.divider,
                  marginTop: 8,
                }}
              >
                <Row>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", color: C.tx }}>
                      {cn(d)}
                    </Text>
                    <M t={d.desc || t("حساب بدون وصف")} />
                    <M
                      t={t("الاستحقاق: {date} · {status}", {
                        date: dateLabel(d.due),
                        status: dueText(days),
                      })}
                      s={{ color: days <= 0 ? R : C.mut }}
                    />
                    {!!last && (
                      <M
                        t={t("آخر عملية: {when}", { when: last })}
                        s={{ fontSize: 12 }}
                      />
                    )}
                  </View>
                  <Text
                    style={{
                      color: col(sg(d)),
                      fontWeight: "700",
                      marginHorizontal: 8,
                    }}
                  >
                    {money(sg(d))}
                  </Text>
                </Row>
              </T>
            ))}
          </Panel>
        )}

        {show("chart") && (
          <Panel s={{ marginTop: 12, padding: 12 }}>
            <Text style={{ fontWeight: "700", color: C.tx }}>
              {t("حركة الأرصدة")}
            </Text>
            <M
              t={t(
                "اختر الأسبوع أو الشهر أو السنة، واسحب المخطط أفقيًا عند الحاجة.",
              )}
              s={{ marginBottom: 4 }}
            />
            <M
              t={t(
                "استخدم الأسهم للتنقل بين الفترات، واضغط على يوم لعرض قيمه، واسحب المخطط أفقيًا عند الحاجة.",
              )}
              s={{ marginBottom: 8, fontSize: 12 }}
            />
            {chartPages.length > 0 ? (
              <ChartPager
                pages={chartPages}
                width={chartWidth}
                t={t}
                currency={currency}
                money={money}
              />
            ) : (
              <M
                t={t("لا توجد بيانات كافية لرسم الحركة بعد.")}
                s={{ textAlign: "center", marginVertical: 20 }}
              />
            )}
          </Panel>
        )}
        {show("volume") && (
          <Panel>
            <Row>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("حجم الحركة")}
              </Text>
              <M t={t("{n} عملية", { n: ledgerTotals.txCount })} />
            </Row>
            <M
              t={t(
                "الداخل والخارج من الديون والدفعات، بما فيها المسددة والمصفرة، دون الديون المعدومة.",
              )}
              s={{ marginTop: 4 }}
            />
            <View
              style={{
                flexDirection: rowDirection,
                gap: 8,
                marginTop: 12,
              }}
            >
              <View
                style={{
                  flex: 1,
                  backgroundColor: C.posSoft,
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <M t={t("الداخل")} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    color: G,
                    fontWeight: "800",
                    fontSize: 17,
                    marginTop: 4,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {money(ledgerTotals.cashIn)}
                </Text>
                <M
                  t={t("{pct}% من الحركة", {
                    pct: ledgerTotals.volume
                      ? Math.round(
                          (ledgerTotals.cashIn / ledgerTotals.volume) * 100,
                        )
                      : 0,
                  })}
                  s={{ fontSize: 12, marginTop: 4 }}
                />
              </View>
              <View
                style={{
                  flex: 1,
                  backgroundColor: C.negSoft,
                  borderRadius: 12,
                  padding: 12,
                }}
              >
                <M t={t("الخارج")} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    color: R,
                    fontWeight: "800",
                    fontSize: 17,
                    marginTop: 4,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {money(ledgerTotals.cashOut)}
                </Text>
                <M
                  t={t("{pct}% من الحركة", {
                    pct: ledgerTotals.volume
                      ? Math.round(
                          (ledgerTotals.cashOut / ledgerTotals.volume) * 100,
                        )
                      : 0,
                  })}
                  s={{ fontSize: 12, marginTop: 4 }}
                />
              </View>
            </View>
            <View
              style={{
                height: 10,
                borderRadius: 4,
                overflow: "hidden",
                backgroundColor: C.soft,
                marginTop: 12,
                flexDirection: rowDirection,
              }}
            >
              <View
                style={{
                  width: `${ledgerTotals.volume ? Math.max(2, (ledgerTotals.cashIn / ledgerTotals.volume) * 100) : 50}%`,
                  backgroundColor: G,
                }}
              />
              <View
                style={{
                  flex: 1,
                  backgroundColor: R,
                }}
              />
            </View>
            <Row s={{ marginTop: 8 }}>
              <M t={t("فرق التدفق")} />
              <Text
                style={{
                  color: C.tx,
                  fontWeight: "700",
                  fontSize: 13,
                }}
              >
                {money(ledgerTotals.net)}
              </Text>
            </Row>
            <M
              t={t(
                "فرق السيولة المتداولة خلال كامل السجل — لا يمثل صافي المركز الحالي",
              )}
              s={{ fontSize: 12, marginTop: 4 }}
            />
            <M
              t={t("ديون: {d} · دفعات: {p} · مسددة: {s}", {
                d: ledgerTotals.debtCount,
                p: ledgerTotals.payCount,
                s: ledgerTotals.settledCount,
              })}
              s={{ marginTop: 4, fontSize: 12 }}
            />
            {!!ledgerTotals.writtenOffCount && (
              <M
                t={t("معدوم: {n} · لي {to} · عليّ {by}", {
                  n: ledgerTotals.writtenOffCount,
                  to: money(ledgerTotals.writtenOffTo),
                  by: money(ledgerTotals.writtenOffBy),
                })}
                s={{ marginTop: 4, fontSize: 12 }}
              />
            )}
          </Panel>
        )}
        {show("reports") && (
          <ReportsCard state={S} t={t} lang={lang} money={money} />
        )}
        {visible < stages.length && <ProgressivePlaceholder t={t} />}
      </Container>
    </View>
  ) : null;
};
