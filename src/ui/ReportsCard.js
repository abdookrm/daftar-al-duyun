import { useMemo, useState } from "react";
import { View } from "react-native";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Dropdown, M, Panel, Row } from "./components";
import { C, G, R, Text } from "./theme";
import { Segmented } from "./Segmented";
import { showAlert } from "./dialogs";
import { isRtl, translateError } from "../i18n.js";
import { buildPeriodReport } from "../reports-core.js";
import { localDateKey } from "../format.js";
import { shareReportCsv, shareReportPdf } from "../reports";

const MetricBox = ({ label, value, color = C.tx, hint, t }) => (
  <View
    style={{
      flexGrow: 1,
      flexBasis: "48%",
      minWidth: 140,
      backgroundColor: C.soft,
      borderRadius: 8,
      padding: 12,
    }}
  >
    <M t={label} s={{ fontSize: 12 }} />
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      style={{ color, fontWeight: "800", fontSize: 17, marginTop: 4 }}
    >
      {value}
    </Text>
    {!!hint && <M t={hint} s={{ fontSize: 12, marginTop: 4 }} />}
  </View>
);

const shiftAnchor = (value, period, delta) => {
  const [year, month, day] = String(value).split("-").map(Number);
  if (period === "day")
    return localDateKey(new Date(year, month - 1, day + delta));
  if (period === "week")
    return localDateKey(new Date(year, month - 1, day + delta * 7));
  if (period === "month")
    return localDateKey(new Date(year, month - 1 + delta, 1));
  return `${year + delta}-01-01`;
};

const PERIODS = ["day", "week", "month", "year"];
const LIMITS = [7, 10, 15, 20, 30];

export const ReportsCard = ({ state, t, lang, money }) => {
  const dir = isRtl(lang) ? "rtl" : "ltr";
  const [period, setPeriod] = useState("month");
  const [anchor, setAnchor] = useState(() => localDateKey());
  const [side, setSide] = useState("all");
  const [contactId, setContactId] = useState("all");
  const [topLimit, setTopLimit] = useState(7);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const contactOptions = useMemo(
    () => [
      ["all", t("كل الزبائن")],
      ...(state?.contacts || [])
        .filter((contact) => !contact.archived && !contact.deletedAt)
        .map((contact) => [String(contact.id), String(contact.n || "")]),
    ],
    [state, t],
  );
  const filteredState = useMemo(() => {
    if (contactId === "all") return state;
    const id = Number(contactId);
    const debts = (state?.debts || []).filter((debt) => debt.c === id);
    const debtIds = new Set(debts.map((debt) => debt.id));
    return {
      ...state,
      contacts: (state?.contacts || []).filter((contact) => contact.id === id),
      debts,
      pays: (state?.pays || []).filter((payment) => debtIds.has(payment.d)),
    };
  }, [state, contactId]);
  const report = useMemo(
    () =>
      buildPeriodReport(filteredState, {
        period,
        anchor,
        lang,
        topLimit,
        side,
      }),
    [filteredState, period, anchor, lang, topLimit, side],
  );
  const nextDisabled = report.end >= localDateKey();
  const periodLabel = t(
    period === "day"
      ? "يومي"
      : period === "week"
        ? "أسبوعي"
        : period === "month"
          ? "شهري"
          : "سنوي",
  );

  const run = async (kind) => {
    if (busy) return;
    setBusy(kind);
    setStatus("");
    try {
      const options = {
        period,
        anchor,
        lang,
        topLimit,
        side,
        dialogTitle: t("تقرير {period}", { period: periodLabel }),
        t,
      };
      if (kind === "csv") {
        await shareReportCsv(filteredState, options);
        setStatus(t("تم تجهيز تقرير CSV."));
      } else {
        const result = await shareReportPdf(filteredState, options);
        if (result?.saved === false) setStatus("");
        else if (result?.saved) setStatus(t("تم حفظ تقرير PDF في الجهاز."));
        else setStatus(t("تم فتح نافذة الطباعة."));
      }
    } catch (error) {
      const message = translateError(lang, error);
      showAlert(
        t("تعذّر تصدير التقرير"),
        message.length > 240
          ? t("تعذّر تصدير التقرير. أعد المحاولة أو صدّر تقريرًا شهريًا.")
          : message,
      );
    } finally {
      setBusy("");
    }
  };

  return (
    <Panel s={{ marginTop: 12 }}>
      <Row>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("التقارير")}
          </Text>
          <M t={t("ملخص الفترة، أعلى الزبائن، وتصدير CSV أو PDF.")} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ActionButton
            label=""
            icon={dir === "rtl" ? "arrowRight" : "arrowLeft"}
            variant="secondary"
            size="sm"
            onPress={() => setAnchor((value) => shiftAnchor(value, period, -1))}
            disabled={!!busy}
            style={{ flexGrow: 0, minWidth: 40 }}
          />
          <Text
            numberOfLines={1}
            style={{
              minWidth: 120,
              textAlign: "center",
              fontWeight: "800",
              fontSize: 13,
              color: C.tx,
            }}
          >
            {report.label}
          </Text>
          <ActionButton
            label=""
            icon={dir === "rtl" ? "arrowLeft" : "arrowRight"}
            variant="secondary"
            size="sm"
            onPress={() => setAnchor((value) => shiftAnchor(value, period, 1))}
            disabled={nextDisabled || !!busy}
            style={{ flexGrow: 0, minWidth: 40 }}
          />
        </View>
      </Row>

      <Segmented
        items={PERIODS.map((value) => ({
          key: value,
          label: t(
            value === "day"
              ? "يومي"
              : value === "week"
                ? "أسبوعي"
                : value === "month"
                  ? "شهري"
                  : "سنوي",
          ),
        }))}
        value={period}
        onChange={(value) => {
          setPeriod(value);
          setAnchor(localDateKey());
          setStatus("");
        }}
        disabled={!!busy}
        size="lg"
        style={{ marginTop: 12 }}
      />

      <Segmented
        items={[
          { key: "all", label: t("الكل") },
          { key: "to", label: t("لي") },
          { key: "by", label: t("عليّ") },
        ]}
        value={side}
        onChange={(value) => {
          setSide(value);
          setStatus("");
        }}
        disabled={!!busy}
        size="lg"
        style={{ marginTop: 8 }}
      />

      <Dropdown
        label={
          contactOptions.find(([key]) => key === contactId)?.[1] ||
          t("كل الزبائن")
        }
        options={contactOptions}
        onSelect={(value) => {
          setContactId(value);
          setStatus("");
        }}
        searchable
        showChevron
        accessibilityLabel={t("تصفية حسب الزبون")}
        s={{ marginTop: 8 }}
      />

      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 8,
          marginTop: 12,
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
          label={t("تغير الفترة")}
          value={money(report.netChange)}
          color={C.tx}
        />
        <MetricBox
          t={t}
          label={t("المتأخرات")}
          value={money(report.overdue.total)}
          color={report.overdue.total ? R : C.tx}
          hint={t("{n} حساب متأخر", { n: report.overdue.count })}
        />
      </View>
      {!!report.newDebts.writtenOffCount && (
        <M
          t={t("ديون معدومة: {n} · {value}", {
            n: report.newDebts.writtenOffCount,
            value: money(report.newDebts.writtenOffTotal),
          })}
          s={{ marginTop: 8, fontSize: 12 }}
        />
      )}
      {!!report.newDebts.zeroDebtCount && (
        <M
          t={t("ديون بمبلغ صفر: {n}", { n: report.newDebts.zeroDebtCount })}
          s={{ marginTop: 4, fontSize: 12 }}
        />
      )}

      <Row s={{ marginTop: 12, gap: 8, flexWrap: "wrap" }}>
        <Text style={{ fontWeight: "700", color: C.tx }}>
          {t("أعلى الزبائن")}
        </Text>
        <M t={t("حسب حجم النشاط")} s={{ fontSize: 12 }} />
        <View style={{ flex: 1 }} />
        {LIMITS.map((value) => (
          <ActionButton
            key={value}
            label={String(value)}
            variant={value === topLimit ? "primary" : "secondary"}
            size="sm"
            onPress={() => setTopLimit(value)}
            disabled={!!busy}
            style={{ flexGrow: 0, minWidth: 38, paddingHorizontal: 8 }}
          />
        ))}
      </Row>
      {report.topCustomers.length ? (
        report.topCustomers.map((customer) => (
          <Row
            key={String(customer.id)}
            s={{
              paddingVertical: 8,
              borderTopWidth: 1,
              borderColor: C.divider,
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
              {!!customer.phone && (
                <M t={customer.phone} s={{ fontSize: 12 }} />
              )}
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
                s={{ fontSize: 12 }}
              />
            </View>
          </Row>
        ))
      ) : (
        <M t={t("لا توجد حركة في هذه الفترة.")} s={{ marginTop: 8 }} />
      )}
      <ButtonRow style={{ marginTop: 12 }}>
        <ActionButton
          label={busy === "csv" ? t("جارٍ…") : t("تصدير CSV")}
          variant="secondary"
          onPress={() => run("csv")}
          disabled={!!busy}
        />
        <ActionButton
          label={
            busy === "pdf"
              ? t("جارٍ…")
              : typeof window !== "undefined" && window.daftarDesktop?.savePdf
                ? t("حفظ PDF")
                : t("تصدير PDF")
          }
          variant="primary"
          onPress={() => run("pdf")}
          disabled={!!busy}
        />
      </ButtonRow>
      {period === "year" && (
        <M
          t={t(
            "التقرير السنوي PDF مختصر بإجماليات شهرية، وCSV يحتفظ بالتفاصيل الكاملة.",
          )}
          s={{ marginTop: 8, fontSize: 12 }}
        />
      )}
      {!!status && (
        <M t={status} s={{ marginTop: 8, color: G, fontWeight: "700" }} />
      )}
    </Panel>
  );
};
