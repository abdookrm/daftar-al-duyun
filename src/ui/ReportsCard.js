import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { Btn, M, Panel, Row } from "./components";
import { C, G, R, Text } from "./theme";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n";
import {
  buildMonthlyReport,
  monthKeyOf,
  shiftMonthKey,
} from "../reports-core.js";
import {
  shareMonthlyReportCsv,
  shareMonthlyReportPdf,
} from "../reports";

const MetricBox = ({ label, value, color = C.tx, hint, t }) => (
  <View
    style={{
      flexGrow: 1,
      flexBasis: "48%",
      minWidth: 140,
      backgroundColor: C.soft,
      borderRadius: 10,
      padding: 10,
    }}
  >
    <M t={label} s={{ fontSize: 11 }} />
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{ color, fontWeight: "800", fontSize: 16, marginTop: 3 }}
    >
      {value}
    </Text>
    {!!hint && <M t={hint} s={{ fontSize: 10, marginTop: 2 }} />}
  </View>
);

export const ReportsCard = ({ state, t, lang, money }) => {
  const dir = lang === "en" ? "ltr" : "rtl";
  const previousGlyph = dir === "rtl" ? "→" : "←";
  const nextGlyph = dir === "rtl" ? "←" : "→";
  const [month, setMonth] = useState(() => monthKeyOf(new Date()));
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const currentMonth = monthKeyOf(new Date());
  const nextDisabled = month >= currentMonth;
  const report = useMemo(
    () => buildMonthlyReport(state, month, { lang }),
    [state, month, lang],
  );

  const run = async (kind) => {
    if (busy) return;
    setBusy(kind);
    setStatus("");
    try {
      if (kind === "csv") {
        await shareMonthlyReportCsv(state, month, {
          lang,
          dialogTitle: t("تقرير شهري"),
          t,
        });
        setStatus(t("تم تجهيز تقرير CSV."));
      } else {
        await shareMonthlyReportPdf(state, month, {
          lang,
          dialogTitle: t("تقرير شهري"),
          t,
        });
        setStatus(t("تم تجهيز تقرير PDF."));
      }
    } catch (error) {
      showAlert(t("تعذّر تصدير التقرير"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  return (
    <Panel s={{ marginTop: 12 }}>
      <Row>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("التقارير الشهرية")}
          </Text>
          <M t={t("ديون جديدة، مدفوعات، صافي التغير، المتأخرات، وأعلى الزبائن.")} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Btn
            t={previousGlyph}
            c={C.mut}
            on={() => setMonth((value) => shiftMonthKey(value, -1))}
            disabled={!!busy}
            s={{ minWidth: 36, paddingHorizontal: 10, paddingVertical: 6 }}
          />
          <Text
            numberOfLines={1}
            style={{
              minWidth: 110,
              textAlign: "center",
              fontWeight: "700",
              color: C.tx,
            }}
          >
            {report.label}
          </Text>
          <Btn
            t={nextGlyph}
            c={C.mut}
            on={() => setMonth((value) => shiftMonthKey(value, 1))}
            disabled={nextDisabled || !!busy}
            s={{ minWidth: 36, paddingHorizontal: 10, paddingVertical: 6 }}
          />
        </View>
      </Row>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
          marginTop: 10,
        }}
      >
        <MetricBox
          t={t}
          label={t("ديون جديدة")}
          value={money(report.newDebts.total)}
          hint={t("{n} دين", { n: report.newDebts.count })}
        />
        <MetricBox
          t={t}
          label={t("مدفوعات")}
          value={money(report.payments.total)}
          hint={t("{n} دفعة", { n: report.payments.count })}
        />
        <MetricBox
          t={t}
          label={t("صافي التغير")}
          value={money(report.netChange)}
          color={report.netChange >= 0 ? G : R}
        />
        <MetricBox
          t={t}
          label={t("المتأخرات")}
          value={money(report.overdue.total)}
          color={report.overdue.total ? R : C.tx}
          hint={t("{n} حساب متأخر", { n: report.overdue.count })}
        />
      </View>
      <Row s={{ marginTop: 10 }}>
        <Text style={{ fontWeight: "700", color: C.tx }}>
          {t("أعلى الزبائن")}
        </Text>
        <M t={t("حسب حجم النشاط")} s={{ fontSize: 10 }} />
      </Row>
      {report.topCustomers.length ? (
        report.topCustomers.map((customer) => (
          <Row
            key={String(customer.id)}
            s={{
              paddingVertical: 6,
              borderTopWidth: 1,
              borderColor: C.bd,
              marginTop: 4,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={{ color: C.tx, fontWeight: "700" }}
              >
                {customer.name}
              </Text>
              {!!customer.phone && <M t={customer.phone} s={{ fontSize: 10 }} />}
            </View>
            <View style={{ alignItems: "flex-end", marginStart: 8 }}>
              <Text style={{ color: C.tx, fontWeight: "700" }}>
                {money(customer.activity)}
              </Text>
              <M
                t={t("ديون {d} · دفعات {p}", {
                  d: money(customer.newDebts),
                  p: money(customer.payments),
                })}
                s={{ fontSize: 10 }}
              />
            </View>
          </Row>
        ))
      ) : (
        <M t={t("لا توجد حركة في هذا الشهر.")} s={{ marginTop: 8 }} />
      )}
      <Row s={{ gap: 8, marginTop: 10 }}>
        <Btn
          t={busy === "csv" ? t("جارٍ…") : t("تصدير CSV")}
          c={C.mut}
          on={() => run("csv")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "pdf" ? t("جارٍ…") : t("تصدير PDF")}
          c={C.pri}
          on={() => run("pdf")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
      </Row>
      {!!status && (
        <M t={status} s={{ marginTop: 6, color: G, fontWeight: "700" }} />
      )}
    </Panel>
  );
};
