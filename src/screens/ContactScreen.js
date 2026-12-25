import React from "react";
import { Btn, M, Row } from "../ui/components";
import { C, G, R, Text, alignStartOf } from "../ui/theme";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { countText, isRtl, translateError } from "../i18n.js";
import { parallelAllEnabled } from "../live-stats-core.js";
import { shareContactStatement, shareContactStatementPdf } from "../statement";
import { showAlert } from "../ui/dialogs";
import { ParallelAmount } from "../ui/LiveStats";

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
                borderRadius: 23,
                backgroundColor: C.soft,
                alignItems: "center",
                justifyContent: "center",
                marginHorizontal: 6,
              }}
            >
              <Text style={{ fontSize: 20, fontWeight: "700", color: C.pri }}>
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
                  ct.ph ? `${t("رقم الهاتف")}: ${ct.ph}` : t("لا يوجد رقم هاتف")
                }
              />
              <M t={countText(lang, cds.length, "حساب واحد", "{n} حسابات")} />
            </View>
          </Row>
          {!!ct.ph && (
            <Row s={{ marginVertical: 10, gap: 8 }}>
              <Btn
                t={t("واتساب")}
                c="#25D366"
                on={() => openWhatsApp(ct.ph)}
                s={{ flex: 1 }}
              />
              <Btn t={t("اتصال")} on={() => callPhone(ct.ph)} s={{ flex: 1 }} />
            </Row>
          )}
          <Row
            s={{
              backgroundColor: C.soft,
              borderRadius: 10,
              paddingVertical: 10,
              marginBottom: 10,
            }}
          >
            <View style={{ flex: 1, alignItems: "center" }}>
              <M t={t("لي")} />
              <Text style={{ color: G, fontWeight: "700", fontSize: 15 }}>
                {money(contactSummary.to)}
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: C.bd }} />
            <View style={{ flex: 1, alignItems: "center" }}>
              <M t={t("عليّ")} />
              <Text style={{ color: R, fontWeight: "700", fontSize: 15 }}>
                {money(contactSummary.by)}
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: C.bd }} />
            <View style={{ flex: 1, alignItems: "center" }}>
              <M t={t("الفرق")} />
              <Text
                style={{
                  color: C.tx,
                  fontWeight: "700",
                  fontSize: 15,
                }}
              >
                {money(contactTotal)}
              </Text>
              {parallelAllEnabled(liveStats) && (
                <ParallelAmount
                  text={parallelMoney(contactTotal)}
                  size={11}
                  style={{ textAlign: "center" }}
                />
              )}
            </View>
          </Row>
          {isSettled && (
            <View
              style={{
                backgroundColor: C.posSoft,
                borderWidth: 1,
                borderColor: C.success,
                borderRadius: 12,
                padding: 12,
                marginBottom: 10,
              }}
            >
              <Text style={{ color: C.tx, fontWeight: "800", fontSize: 14 }}>
                {t("اكتمل حساب هذا الزبون")}
              </Text>
              <M
                t={t("الرصيد صفر. أنشئ كشف حساب PDF وشاركه مع الزبون.")}
                s={{ marginTop: 3 }}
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
                s={{ marginTop: 9 }}
              />
            </View>
          )}
          {!!contactBehavior && (
            <Row
              s={{
                backgroundColor: C.soft,
                borderRadius: 10,
                paddingVertical: 9,
                marginBottom: 10,
              }}
            >
              <View style={{ flex: 1, alignItems: "center" }}>
                <M t={t("أعلى سقف رصيد")} s={{ fontSize: 10 }} />
                <Text
                  style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
                  numberOfLines={1}
                >
                  {money(contactBehavior.peakBalance)}
                </Text>
              </View>
              <View style={{ width: 1, backgroundColor: C.bd }} />
              <View style={{ flex: 1, alignItems: "center" }}>
                <M t={t("متوسط الفترة بين الدفعات")} s={{ fontSize: 10 }} />
                <Text
                  style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
                  numberOfLines={1}
                >
                  {contactBehavior.averagePaymentInterval == null
                    ? "—"
                    : t("{n} يوم", {
                        n: contactBehavior.averagePaymentInterval,
                      })}
                </Text>
              </View>
              <View style={{ width: 1, backgroundColor: C.bd }} />
              <View style={{ flex: 1, alignItems: "center" }}>
                <M t={t("إجمالي العمليات")} s={{ fontSize: 10 }} />
                <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
                  {contactBehavior.operations}
                </Text>
              </View>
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
            paddingHorizontal: 10,
            paddingTop: 8,
            paddingBottom: Math.max(10, insets.bottom + 6),
            borderTopWidth: 1,
            borderColor: C.bd,
            backgroundColor: C.card,
          }}
        >
          <Row>
            <Btn
              t={t("+ دين")}
              on={() => newDebt(ct.id)}
              s={{ flex: 1, marginHorizontal: 2, paddingVertical: 6 }}
            />
            <Btn
              t={t("سداد كلي")}
              c={G}
              on={() => settleContact(ct)}
              s={{ flex: 1, marginHorizontal: 2, paddingVertical: 6 }}
            />
            <Btn
              t={statementBusy ? t("جارٍ…") : t("كشف PDF")}
              c={C.pri}
              disabled={statementBusy}
              on={exportPdf}
              s={{ flex: 1, marginHorizontal: 2, paddingVertical: 6 }}
            />
          </Row>
          <Row s={{ marginTop: 6 }}>
            <Btn
              t={t("CSV")}
              c={C.mut}
              disabled={statementBusy}
              on={exportCsv}
              s={{ flex: 1, marginHorizontal: 2, paddingVertical: 6 }}
            />
            <Btn
              t={t("تعديل")}
              c={C.mut}
              on={() => setM({ k: "name", c: ct })}
              s={{ flex: 1, marginHorizontal: 2, paddingVertical: 6 }}
            />
            <Btn
              t={t("حذف")}
              c={R}
              on={() => removeContact(ct, () => setSub(null))}
              s={{ flex: 1, marginHorizontal: 2, paddingVertical: 6 }}
            />
          </Row>
        </View>
      </View>
    )
  );
};
