import { View } from "react-native";
import { Btn, Card, Dropdown, M, Row } from "./components";
import { C, Text } from "./theme";
import { countryName, currencyLabel, currencyOptions } from "../currencies.js";
import { formatParallelRate } from "../live-stats-core.js";

export const CurrencyCard = ({
  currency,
  secondaryCurrency,
  lang,
  t,
  setCurrency,
  setSecondaryCurrency,
  parallelRate,
  parallelStatus,
  onOpenExtensions,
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
  return (
    <Card>
      <Text style={{ fontWeight: "700" }}>{t("العملة")}</Text>
      <M
        t={t(
          "اختر العملة الرئيسية والعملة الثانوية. تظهر أسماء الدول والأعلام داخل القائمة.",
        )}
        s={{ marginVertical: 6 }}
      />
      <View style={{ gap: 8 }}>
        <View>
          <M
            t={t("العملة الرئيسية")}
            s={{ fontWeight: "700", color: C.tx, marginBottom: 3 }}
          />
          <Dropdown
            label={currencyLabel(currency, lang, { compact: true })}
            options={currencyOptions(lang)}
            value={currency}
            onSelect={setCurrency}
            accessibilityLabel={t("العملة الرئيسية")}
            searchable
            searchPlaceholder={t("ابحث عن عملة…")}
            emptyLabel={t("لا توجد نتائج.")}
            showChevron
            s={{ width: "100%" }}
          />
          <M
            t={countryName(currency, lang)}
            s={{ fontSize: 10, marginTop: 3 }}
          />
        </View>
        <View>
          <M
            t={t("العملة الثانوية")}
            s={{ fontWeight: "700", color: C.tx, marginBottom: 3 }}
          />
          <Dropdown
            label={currencyLabel(secondaryCurrency, lang, { compact: true })}
            options={currencyOptions(lang, { exclude: [currency] })}
            value={secondaryCurrency}
            onSelect={setSecondaryCurrency}
            accessibilityLabel={t("العملة الثانوية")}
            searchable
            searchPlaceholder={t("ابحث عن عملة…")}
            emptyLabel={t("لا توجد نتائج.")}
            showChevron
            s={{ width: "100%" }}
          />
          <M
            t={countryName(secondaryCurrency, lang)}
            s={{ fontSize: 10, marginTop: 3 }}
          />
        </View>
      </View>
      <Row s={{ marginTop: 10, gap: 8, flexWrap: "wrap" }}>
        {!!rateText && (
          <M
            t={t("سوق موازي — غير رسمي")}
            s={{
              fontSize: 10,
              fontWeight: "700",
              color: C.dangerText || "#b91c1c",
            }}
          />
        )}
        <M
          t={
            rateText
              ? t("متوسط السوق الموازي: {rate}", { rate: rateText })
              : statusText ||
                t("اختر عرض السوق الموازي من إعدادات الإحصائيات الحية.")
          }
          s={{
            flex: 1,
            minWidth: 180,
            fontSize: 10,
            color: rateText ? C.tx : C.mut,
          }}
        />
        {parallelStatus === "missing" && !!onOpenExtensions && (
          <Btn
            t={t("فتح الإضافات")}
            c={C.mut}
            on={onOpenExtensions}
            s={{ minWidth: 0, paddingVertical: 7, paddingHorizontal: 10 }}
          />
        )}
      </Row>
      <M
        t={t("يُدار عرض السوق الموازي من إعدادات الإحصائيات الحية.")}
        s={{ fontSize: 10, marginTop: 6 }}
      />
    </Card>
  );
};
