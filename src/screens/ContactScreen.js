import React from "react";
import { Btn, M, Metric, Row } from "../ui/components";
import { bidiIsolate } from "../ui/direction.js";
import { C, G, R, Text, alignStartOf, rowDirectionOf } from "../ui/theme";
import { FlatList, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { countText, isRtl, translateError } from "../i18n.js";
import { parallelAllEnabled } from "../live-stats-core.js";
import { shareContactStatement, shareContactStatementPdf } from "../statement";
import { showAlert } from "../ui/dialogs";
import { ParallelAmount } from "../ui/LiveStats";

const SummaryLine = ({ dir, label, value, color }) => (
  <View
    style={{
      flexDirection: rowDirectionOf(dir),
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    }}
  >
    <M t={label} s={{ flexShrink: 0 }} />
    <Text
      numberOfLines={2}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
      maxFontSizeMultiplier={1.2}
      style={{
        flexShrink: 1,
        minWidth: 0,
        color,
        fontWeight: "800",
        fontSize: 13,
        fontVariant: ["tabular-nums"],
      }}
    >
      {value}
    </Text>
  </View>
);

export const ContactScreen = ({ ctx }) => {
  const {
    S,
    callPhone,
    cds,
    contactDebtCard,
    contactBehavior,
    contactSummary,
    contactTotal,
    ct,
    lang,
    liveStats,
    money,
    newDebt,
    openWhatsApp,
    parallelMoney,
    removeContact,
    setM,
    setSub,
    settleContact,
    t,
  } = ctx;
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  // Three metric columns cannot hold a long amount under ~380px, so narrow
  // screens stack the label and value instead of shrinking digits away.
  const stacked = screenWidth < 380;
  const dir = isRtl(lang) ? "rtl" : "ltr";
  const [statementBusy, setStatementBusy] = React.useState(false);
  const isSettled =
    cds.length > 0 && Math.abs(Number(contactTotal) || 0) < 0.005;
  const runStatement = async (task) => {
    if (statementBusy) return;
    setStatementBusy(true);
    try {
      await task();
    } catch (error) {
      showAlert(t("تعذّر إنشاء كشف الحساب"), translateError(lang, error));
    } finally {
      setStatementBusy(false);
    }
  };
  const exportPdf = () =>
    runStatement(() =>
      shareContactStatementPdf(S, ct.id, {
        lang,
        dialogTitle: t("كشف حساب"),
        t,
      }),
    );
  const exportCsv = () =>
    runStatement(() =>
      shareContactStatement(S, ct.id, {
        lang,
        dialogTitle: t("كشف حساب"),
        t,
      }),
    );
  return (
    ct && (
      <View style={{ flex: 1 }}>
        <View style={{ padding: 16, paddingBottom: 8 }}>
          <Btn
            t={t("رجوع")}
            icon={isRtl(lang) ? "arrowRight" : "arrowLeft"}
            iconSize={15}
            c={C.mut}
            on={() => setSub(null)}
            s={{ alignSelf: alignStartOf(isRtl(lang) ? "rtl" : "ltr") }}
          />
          <Row s={{ alignItems: "flex-start", marginTop: 12 }}>
            <View
              style={{
                width: 46,
                height: 46,
                borderRadius: 20,
                backgroundColor: C.soft,
                alignItems: "center",
                justifyContent: "center",
                marginHorizontal: 8,
              }}
            >
              <Text
                style={{ fontSize: 20, fontWeight: "700", color: C.priText }}
              >
                {String(ct.n || "?")
                  .trim()
                  .charAt(0)}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 20, fontWeight: "700", color: C.tx }}>
                {ct.n}
              </Text>
              <M
                t={
                  ct.ph
                    ? `${t("رقم الهاتف")}: ${bidiIsolate(ct.ph)}`
                    : t("لا يوجد رقم هاتف")
                }
              />
              <M t={countText(lang, cds.length, "حساب واحد", "{n} حسابات")} />
            </View>
          </Row>
          {!!ct.ph && (
            <Row s={{ marginVertical: 12, gap: 8 }}>
              <Btn
                t={t("واتساب")}
                c="#25D366"
                on={() => openWhatsApp(ct.ph)}
                s={{ flex: 1 }}
              />
              <Btn t={t("اتصال")} on={() => callPhone(ct.ph)} s={{ flex: 1 }} />
            </Row>
          )}
          {stacked ? (
            <View
              style={{
                backgroundColor: C.soft,
                borderRadius: 8,
                paddingVertical: 12,
                paddingHorizontal: 12,
                marginBottom: 12,
                gap: 8,
              }}
            >
              <SummaryLine
                dir={dir}
                label={t("لي")}
                value={money(contactSummary.to)}
                color={G}
              />
              <SummaryLine
                dir={dir}
                label={t("عليّ")}
                value={money(contactSummary.by)}
                color={R}
              />
              <SummaryLine
                dir={dir}
                label={t("الفرق")}
                value={money(contactTotal)}
                color={C.tx}
              />
              {parallelAllEnabled(liveStats) && (
                <SummaryLine
                  dir={dir}
                  label={t("سعر السوق الموازي")}
                  value={parallelMoney(contactTotal)}
                  color={C.mut}
                />
              )}
            </View>
          ) : (
            <Row
              s={{
                backgroundColor: C.soft,
                borderRadius: 8,
                paddingVertical: 12,
                marginBottom: 12,
              }}
            >
              <Metric
                label={t("لي")}
                value={money(contactSummary.to)}
                color={G}
              />
              <View style={{ width: 1, backgroundColor: C.divider }} />
              <Metric
                label={t("عليّ")}
                value={money(contactSummary.by)}
                color={R}
              />
              <View style={{ width: 1, backgroundColor: C.divider }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Metric
                  label={t("الفرق")}
                  value={money(contactTotal)}
                  color={C.tx}
                />
                {parallelAllEnabled(liveStats) && (
                  <ParallelAmount
                    text={parallelMoney(contactTotal)}
                    size={11}
                    style={{ textAlign: "center" }}
                  />
                )}
              </View>
            </Row>
          )}
          {isSettled && (
            <View
              style={{
                backgroundColor: C.posSoft,
                borderWidth: 1,
                borderColor: C.success,
                borderRadius: 12,
                padding: 12,
                marginBottom: 12,
              }}
            >
              <Text style={{ color: C.tx, fontWeight: "800", fontSize: 13 }}>
                {t("اكتمل حساب هذا الزبون")}
              </Text>
              <M
                t={t("الرصيد صفر. أنشئ كشف حساب PDF وشاركه مع الزبون.")}
                s={{ marginTop: 4 }}
              />
              <Btn
                t={
                  statementBusy
                    ? t("جارٍ تجهيز الكشف…")
                    : t("إنشاء كشف حساب PDF")
                }
                c={C.success}
                disabled={statementBusy}
                on={exportPdf}
                s={{ marginTop: 8 }}
              />
            </View>
          )}
          {!!contactBehavior && (
            <Row
              s={{
                backgroundColor: C.soft,
                borderRadius: 8,
                paddingVertical: 8,
                marginBottom: 12,
                flexDirection: stacked ? "column" : undefined,
                alignItems: stacked ? "stretch" : undefined,
                gap: stacked ? 6 : undefined,
              }}
            >
              <Metric
                label={t("أعلى سقف رصيد")}
                value={money(contactBehavior.peakBalance)}
                color={C.tx}
                compact
              />
              {stacked ? null : (
                <View style={{ width: 1, backgroundColor: C.divider }} />
              )}
              <Metric
                label={t("متوسط الفترة بين الدفعات")}
                value={
                  contactBehavior.averagePaymentInterval == null
                    ? "—"
                    : t("{n} يوم", {
                        n: contactBehavior.averagePaymentInterval,
                      })
                }
                color={C.tx}
                compact
              />
              {stacked ? null : (
                <View style={{ width: 1, backgroundColor: C.divider }} />
              )}
              <Metric
                label={t("إجمالي العمليات")}
                value={String(contactBehavior.operations)}
                color={C.tx}
                compact
              />
            </Row>
          )}
        </View>
        <FlatList
          style={{ flex: 1 }}
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
          data={cds}
          keyExtractor={(d) => String(d.id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
          ListEmptyComponent={
            <M
              t={t("لا توجد حسابات دين")}
              s={{ textAlign: "center", marginTop: 16 }}
            />
          }
          renderItem={({ item }) => contactDebtCard(item)}
        />
        <View
          style={{
            paddingHorizontal: 12,
            paddingTop: 8,
            paddingBottom: Math.max(10, insets.bottom + 6),
            borderTopWidth: 1,
            borderColor: C.divider,
            backgroundColor: C.card,
          }}
        >
          <Row>
            <Btn
              t={t("+ دين")}
              on={() => newDebt(ct.id)}
              s={{ flex: 1, marginHorizontal: 4, paddingVertical: 8 }}
            />
            <Btn
              t={t("سداد كلي")}
              c={G}
              on={() => settleContact(ct)}
              s={{ flex: 1, marginHorizontal: 4, paddingVertical: 8 }}
            />
            <Btn
              t={statementBusy ? t("جارٍ…") : t("كشف PDF")}
              c={C.pri}
              disabled={statementBusy}
              on={exportPdf}
              s={{ flex: 1, marginHorizontal: 4, paddingVertical: 8 }}
            />
          </Row>
          <Row s={{ marginTop: 8 }}>
            <Btn
              t={t("CSV")}
              c={C.mut}
              disabled={statementBusy}
              on={exportCsv}
              s={{ flex: 1, marginHorizontal: 4, paddingVertical: 8 }}
            />
            <Btn
              t={t("تعديل")}
              c={C.mut}
              on={() => setM({ k: "name", c: ct })}
              s={{ flex: 1, marginHorizontal: 4, paddingVertical: 8 }}
            />
            <Btn
              t={t("حذف")}
              c={R}
              on={() => removeContact(ct, () => setSub(null))}
              s={{ flex: 1, marginHorizontal: 4, paddingVertical: 8 }}
            />
          </Row>
        </View>
      </View>
    )
  );
};
