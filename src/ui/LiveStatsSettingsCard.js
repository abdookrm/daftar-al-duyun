import { Btn, Card, M, Row } from "./components";
import { C, Text } from "./theme";
import { formatParallelRate } from "../live-stats-core.js";

export const LiveStatsSettingsCard = ({
  enabled,
  onToggle,
  parallelScope = "off",
  onParallelScope,
  parallelRate,
  parallelStatus,
  t,
}) => {
  const rateText = formatParallelRate(parallelRate);
  const statusText =
    parallelStatus === "missing"
      ? t("ثبّت إضافة أسعار العملات واختر مصدر السوق الموازي لعرض المقابل.")
      : parallelStatus === "loading"
        ? t("جارٍ جلب متوسط السوق الموازي…")
        : parallelStatus === "unavailable"
          ? t("تعذّر جلب سعر السوق الموازي الآن.")
          : "";
  const options = [
    ["off", t("معطّل")],
    ["home", t("الرئيسية فقط")],
    ["all", t("كل المبالغ")],
  ];
  return (
    <Card>
      <Row>
        <Text style={{ fontWeight: "800", color: C.tx }}>
          {t("الإحصائيات الحية")}
        </Text>
        <Text
          style={{
            color: enabled ? C.success : C.mut,
            fontWeight: "800",
            fontSize: 12,
          }}
        >
          {enabled ? t("مفعّلة") : t("متوقفة")}
        </Text>
      </Row>
      <M
        t={t(
          "تعرض بطاقات الزبائن أشرطة نسب مئوية، وتعرض الحسابات الفرعية نسبة كل حساب من إجمالي الزبون.",
        )}
        s={{ marginVertical: 6 }}
      />
      <Btn
        t={enabled ? t("إيقاف الإحصائيات الحية") : t("تشغيل الإحصائيات الحية")}
        c={enabled ? C.mut : C.pri}
        on={() => onToggle(!enabled)}
      />
      <M
        t={t(
          "هذه المؤشرات تُحسب من بيانات الديون الحالية ولا تُضاف إلى قاعدة البيانات. زر «مباشر» العائم في شاشة الديون يتحكم بها أيضًا.",
        )}
        s={{ fontSize: 10, marginTop: 6 }}
      />

      <M
        t={t("سعر السوق الموازي")}
        s={{ marginTop: 12, fontWeight: "800", color: C.tx }}
      />
      <M
        t={t(
          "اختر أين يظهر المقابل التقريبي تحت المبلغ: في الرئيسية فقط، أو في كل المبالغ والإحصائيات.",
        )}
        s={{ fontSize: 10, marginTop: 3 }}
      />
      <Row s={{ gap: 6, marginTop: 8 }}>
        {options.map(([scope, label]) => (
          <Btn
            key={scope}
            t={label}
            c={parallelScope === scope ? C.pri : C.mut}
            on={() => onParallelScope?.(scope)}
            s={{ flex: 1, minWidth: 0, paddingHorizontal: 4 }}
          />
        ))}
      </Row>
      <M
        t={
          rateText
            ? t("متوسط السوق الموازي: {rate}", { rate: rateText })
            : statusText || t("شغّل الخيار أعلاه لعرض المقابل.")
        }
        s={{ fontSize: 10, marginTop: 6, color: rateText ? C.tx : C.mut }}
      />
      <M
        t={t(
          "حجم سعر السوق الموازي يتناسب مع حجم المبلغ الرئيسي، ويبقى أصغر منه قليلًا.",
        )}
        s={{ fontSize: 10, marginTop: 3, color: C.mut }}
      />
    </Card>
  );
};
