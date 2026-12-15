import { C, G, R, Text } from "../ui/theme";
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
  const { S, ShareBar, by, chartPages, chartWidth, cn, currency, dueAlerts, dueText, homeActive, lang, ledgerTotals, money, outstandingBy, outstandingTo, parallel, rowDirection, setSub, setSummaryOpen, setSummaryView, sg, t, to, windowWidth } = ctx;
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
  return (
homeActive ? (
    <View style={{ flex: 1 }}>
      <Container {...containerProps}>
        <H t={t("ملخص الديون")} />
        <Row s={{ gap: 8, alignItems: "stretch", marginBottom: 10 }}>
          <Card
            s={{
              flex: 1,
              minWidth: 0,
              marginBottom: 0,
              justifyContent: "center",
              alignItems: "center",
              paddingVertical: 14,
              paddingHorizontal: 10,
            }}
          >
            <M t={t("الفرق بين السجلين")} s={{ textAlign: "center" }} />
            <Text
              numberOfLines={1}
              style={{
                textAlign: "center",
                fontSize: windowWidth < 480 ? 18 : windowWidth < 700 ? 24 : 28,
                fontWeight: "800",
                color: C.tx,
                marginVertical: 4,
                fontVariant: ["tabular-nums"],
              }}
            >
              {money(to - by)}
            </Text>
            {!!parallel?.enabled && (
              <ParallelAmount
                text={parallel.text(to - by)}
                size={windowWidth < 600 ? 10 : 12}
                style={{ textAlign: "center" }}
              />
            )}
            <M
              t={t("فرق محاسبي بين المتبقي لي والمتبقي عليّ، وليس عجزاً.")}
              s={{ textAlign: "center", fontSize: 11 }}
            />
          </Card>

          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <Card
              s={{
                flex: 1,
                marginBottom: 0,
                justifyContent: "center",
                paddingVertical: 10,
                paddingHorizontal: 10,
              }}
            >
              <M t={t("المتبقي لي")} />
              <Text
                numberOfLines={1}
                style={{
                  color: G,
                  fontWeight: "800",
                  fontSize: windowWidth < 600 ? 14 : 16,
                  marginTop: 3,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(to)}
              </Text>
              {!!parallel?.enabled && (
                <ParallelAmount
                  text={parallel.text(to)}
                  size={windowWidth < 600 ? 10 : 12}
                />
              )}
              <ShareBar
                ratio={outstandingTo}
                color={G}
                s={{ marginTop: 8 }}
              />
            </Card>
            <Card
              s={{
                flex: 1,
                marginBottom: 0,
                justifyContent: "center",
                paddingVertical: 10,
                paddingHorizontal: 10,
              }}
            >
              <ShareBar ratio={outstandingBy} color={R} s={{ marginBottom: 8 }} />
              <M t={t("المتبقي عليّ")} />
              <Text
                numberOfLines={1}
                style={{
                  color: R,
                  fontWeight: "800",
                  fontSize: windowWidth < 600 ? 14 : 16,
                  marginTop: 3,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(by)}
              </Text>
              {!!parallel?.enabled && (
                <ParallelAmount
                  text={parallel.text(by)}
                  size={windowWidth < 600 ? 10 : 12}
                />
              )}
            </Card>
          </View>
        </Row>

        {show("alerts") && dueAlerts.length > 0 && (
          <Panel s={{ marginTop: 12, borderColor: C.bd }}>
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
                  paddingVertical: 9,
                  borderTopWidth: 1,
                  borderColor: C.bd,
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
                        s={{ fontSize: 11 }}
                      />
                    )}
                  </View>
                  <Text
                    style={{
                      color: col(sg(d)),
                      fontWeight: "700",
                      marginHorizontal: 6,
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
        <Panel s={{ marginTop: 12, padding: 10 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("حركة الأرصدة")}
          </Text>
          <M
            t={t("اختر الأسبوع أو الشهر أو السنة، واسحب المخطط أفقيًا عند الحاجة.")}
            s={{ marginBottom: 2 }}
          />
          <M
            t={t(
              "استخدم الأسهم للتنقل بين الفترات، واضغط على يوم لعرض قيمه، واسحب المخطط أفقيًا عند الحاجة.",
            )}
            s={{ marginBottom: 6, fontSize: 11 }}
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
              s={{ textAlign: "center", marginVertical: 18 }}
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
                  fontSize: 16,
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
                s={{ fontSize: 11, marginTop: 2 }}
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
                  fontSize: 16,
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
                s={{ fontSize: 11, marginTop: 2 }}
              />
            </View>
          </View>
          <View
            style={{
              height: 10,
              borderRadius: 5,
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
                fontSize: 14,
              }}
            >
              {money(ledgerTotals.net)}
            </Text>
          </Row>
          <M
            t={t(
              "فرق السيولة المتداولة خلال كامل السجل — لا يمثل صافي المركز الحالي",
            )}
            s={{ fontSize: 10, marginTop: 2 }}
          />
          <M
            t={t("ديون: {d} · دفعات: {p} · مسددة: {s}", {
              d: ledgerTotals.debtCount,
              p: ledgerTotals.payCount,
              s: ledgerTotals.settledCount,
            })}
            s={{ marginTop: 4, fontSize: 11 }}
          />
          {!!ledgerTotals.writtenOffCount && (
            <M
              t={t("معدوم: {n} · لي {to} · عليّ {by}", {
                n: ledgerTotals.writtenOffCount,
                to: money(ledgerTotals.writtenOffTo),
                by: money(ledgerTotals.writtenOffBy),
              })}
              s={{ marginTop: 2, fontSize: 10 }}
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
  ) : null
  );
};
