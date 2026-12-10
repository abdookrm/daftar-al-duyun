import React from "react";
import { Btn, M, Row } from "../ui/components";
import { C, G, R, Text } from "../ui/theme";
import { FlatList, View } from "react-native";
import { col } from "../ui/helpers";
import { countText, translateError } from "../i18n";
import { shareContactStatement } from "../statement";
import { showAlert } from "../ui/dialogs";

export const ContactScreen = ({ ctx }) => {
  const { S, callPhone, cds, contactDebtCard, contactSummary, contactTotal, ct, lang, money, newDebt, openWhatsApp, removeContact, setM, setSub, settleContact, t } = ctx;
  return (
ct && (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <Btn
          t={t("→ رجوع")}
          c={C.mut}
          on={() => setSub(null)}
          s={{ alignSelf: "flex-start" }}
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
              {String(ct.n || "?").trim().charAt(0)}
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
            <M
              t={countText(
                lang,
                cds.length,
                "حساب واحد",
                "{n} حسابات",
              )}
            />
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
            <Btn
              t={t("اتصال")}
              on={() => callPhone(ct.ph)}
              s={{ flex: 1 }}
            />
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
            <M t={t("الصافي")} />
            <Text
              style={{
                color: col(contactTotal),
                fontWeight: "700",
                fontSize: 15,
              }}
            >
              {money(contactTotal)}
            </Text>
          </View>
        </Row>
      </View>
      <FlatList
        style={{ flex: 1 }}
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
          padding: 12,
          borderTopWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.card,
        }}
      >
        <Row>
          <Btn
            t={t("+ دين جديد")}
            on={() => newDebt(ct.id)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
          <Btn
            t={t("سداد الدين الكلي")}
            c={G}
            on={() => settleContact(ct)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
        </Row>
        <Btn
          t={t("كشف حساب CSV")}
          c={C.pri}
          on={async () => {
            try {
              await shareContactStatement(S, ct.id, {
                lang,
                dialogTitle: t("كشف حساب"),
                t,
              });
            } catch (e) {
              showAlert(
                t("تعذّر إنشاء كشف الحساب"),
                translateError(lang, e),
              );
            }
          }}
          s={{ marginTop: 8 }}
        />
        <Row s={{ marginTop: 8 }}>
          <Btn
            t={t("تعديل البيانات")}
            c={C.mut}
            on={() => setM({ k: "name", c: ct })}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
          <Btn
            t={t("حذف الزبون")}
            c={R}
            on={() => removeContact(ct, () => setSub(null))}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
        </Row>
      </View>
    </View>
  )
  );
};
