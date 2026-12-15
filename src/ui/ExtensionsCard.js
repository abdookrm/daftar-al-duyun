import { useMemo, useState } from "react";
import { TouchableOpacity as T, View } from "react-native";
import { Btn, Card, Dropdown, M, Row } from "./components";
import { C, R, Text, nativeRTL } from "./theme";
import { ExtensionQuoteRows } from "./ExtensionQuotes";
import { effectiveConfig } from "../extensions-unified.js";
import { currencyLabel, currencyOptions } from "../currencies.js";
import { isRtl, localeOf } from "../i18n.js";

const formatUpdated = (value, lang) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(localeOf(lang), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const CATEGORY_ORDER = [
  "all",
  "currency",
  "crypto",
  "stocks",
  "commodities",
  "indices",
];
const CATEGORY_LABELS = {
  all: "الكل",
  currency: "عملات",
  crypto: "مشفرة",
  stocks: "أسهم",
  commodities: "سلع",
  indices: "مؤشرات",
};

const ExtensionConfigControls = ({
  item,
  settings,
  onConfigChange,
  t,
  lang,
}) => {
  if (!item?.configOptions || !onConfigChange) return null;
  const config = effectiveConfig(item, settings);
  return (
    <Row s={{ gap: 6, flexWrap: "wrap", marginTop: 8 }}>
      {Object.entries(item.configOptions).map(([key, option]) => {
        const isCurrency =
          item.type === "currency" && ["base", "quote", "fiat"].includes(key);
        const choices = isCurrency
          ? currencyOptions(lang)
          : (option.options || []).map(([value, label]) => [value, t(label)]);
        const selected = String(config[key] || option.options?.[0]?.[0] || "");
        return (
          <View key={key} style={{ flex: 1, minWidth: 130 }}>
            <M t={t(option.label)} s={{ fontSize: 10, marginBottom: 3 }} />
            <Dropdown
              label={
                isCurrency
                  ? currencyLabel(selected, lang, { compact: true })
                  : selected
              }
              options={choices}
              value={config[key]}
              onSelect={(value) => onConfigChange(item.id, { [key]: value })}
              accessibilityLabel={t(option.label)}
              searchable={choices.length > 12}
              searchPlaceholder={t("ابحث عن عملة…")}
              emptyLabel={t("لا توجد نتائج.")}
              s={{ width: "100%" }}
            />
          </View>
        );
      })}
    </Row>
  );
};

export const ExtensionsCard = ({
  catalog,
  installed,
  data,
  busyId,
  error,
  onToggle,
  onRefreshAll,
  onConfigChange,
  settings,
  t,
  lang,
  installedOnly = false,
  manage = true,
  showRefreshAll = true,
}) => {
  const [category, setCategory] = useState("all");
  const dir = isRtl(lang) ? "rtl" : "ltr";
  const chipsDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  const categories = useMemo(() => {
    if (installedOnly) return [];
    const present = new Set(
      (catalog || []).map((item) => item.category || item.type),
    );
    return CATEGORY_ORDER.filter((key) => key === "all" || present.has(key));
  }, [catalog, installedOnly]);
  const filtered = useMemo(() => {
    const enabled = new Set(installed || []);
    return (catalog || []).filter(
      (item) =>
        (!installedOnly || enabled.has(item.id)) &&
        (category === "all" || (item.category || item.type) === category),
    );
  }, [catalog, category, installed, installedOnly]);

  return (
    <View>
      <Card s={{ marginBottom: 12 }}>
        <Row>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {installedOnly ? t("الإضافات المفعّلة") : t("الإضافات")}
          </Text>
          <M
            t={
              installedOnly
                ? t("المفعّلة: {n}", { n: installed.length })
                : t("المثبتة: {n} من {total}", {
                    n: installed.length,
                    total: (catalog || []).length,
                  })
            }
            s={{ fontSize: 11 }}
          />
        </Row>
        <M
          t={
            installedOnly
              ? t(
                  "إضافات اخترتها من الإعدادات. استخدم زر التحديث العائم لجلب أحدث الأسعار.",
                )
              : t(
                  "اختر الإضافات التي تريد عرضها، ويمكنك تغيير عملتها أو مصدرها في أي وقت. الإضافات بيانات فقط ولا تنفذ كودًا داخل التطبيق.",
                )
          }
          s={{ marginVertical: 6 }}
        />
        {showRefreshAll && !!onRefreshAll && !!installed.length && (
          <Btn
            t={busyId === "all" ? t("جارٍ…") : t("تحديث الكل")}
            c={C.mut}
            on={onRefreshAll}
            disabled={!!busyId}
            s={{ marginBottom: 8 }}
          />
        )}
        {!catalog && <M t={t("جارٍ تحميل كتالوج الإضافات…")} />}
        {!!catalog && !!categories.length && (
          <View
            style={{
              flexDirection: chipsDirection,
              flexWrap: "wrap",
              gap: 6,
              marginVertical: 8,
            }}
          >
            {categories.map((key) => {
              const active = category === key;
              return (
                <T
                  key={key}
                  onPress={() => setCategory(key)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: active ? C.pri : C.bd,
                    backgroundColor: active ? C.pri : C.card,
                  }}
                >
                  <Text
                    style={{
                      color: active ? "#fff" : C.mut,
                      fontSize: 12,
                      fontWeight: active ? "700" : "400",
                    }}
                  >
                    {t(CATEGORY_LABELS[key] || key)}
                  </Text>
                </T>
              );
            })}
          </View>
        )}
        {!!catalog && !filtered.length && (
          <M
            t={
              installedOnly
                ? t("فعّل الإضافات من الإعدادات لتظهر هنا.")
                : t("لا توجد إضافات في هذا التصنيف.")
            }
            s={{ marginTop: 8 }}
          />
        )}
        {!!error && <M t={error} s={{ color: R, marginTop: 8 }} />}
        <M
          t={t(
            "يُحمّل الكتالوج من GitHub. أسعار الأسهم والسلع والمؤشرات عبر TradingView غير رسمية وقد تتوقف أو تُحجب على الويب، مع Yahoo كبديل احتياطي.",
          )}
          s={{ fontSize: 10, marginTop: 10 }}
        />
      </Card>
      {!!filtered.length && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {filtered.map((item) => {
            const enabled = installed.includes(item.id);
            const result = data?.[item.id];
            const updatedAt = formatUpdated(result?.fetchedAt, lang);
            return (
              <Card
                key={item.id}
                s={{
                  flexGrow: 1,
                  flexBasis: 300,
                  minWidth: 260,
                  maxWidth: 480,
                  marginBottom: 0,
                }}
              >
                <Row>
                  <Text
                    style={{
                      flex: 1,
                      fontWeight: "800",
                      color: C.tx,
                      textAlign: isRtl(lang) ? "right" : "left",
                    }}
                  >
                    {lang === "ar" ? item.nameAr : item.name}
                  </Text>
                  <M t={item.license} s={{ fontSize: 10 }} />
                </Row>
                <M
                  t={lang === "ar" ? item.descriptionAr : item.description}
                  s={{ marginTop: 3 }}
                />
                <M
                  t={t("المزود: {provider}", {
                    provider: result?.source || item.provider,
                  })}
                  s={{ fontSize: 10, marginTop: 2 }}
                />
                {enabled && (
                  <M
                    t={
                      updatedAt
                        ? t("آخر تحديث: {date}", { date: updatedAt })
                        : t("لم يتم تحديث هذه الإضافة بعد.")
                    }
                    s={{ fontSize: 10, marginTop: 2 }}
                  />
                )}
                {enabled && (
                  <ExtensionConfigControls
                    item={item}
                    settings={settings}
                    onConfigChange={onConfigChange}
                    t={t}
                    lang={lang}
                  />
                )}
                {manage && (
                  <Row s={{ gap: 8, marginTop: 8 }}>
                    <Btn
                      t={enabled ? t("إزالة الإضافة") : t("تثبيت الإضافة")}
                      c={enabled ? C.mut : C.pri}
                      on={() => onToggle(item.id, !enabled)}
                      s={{ flex: 1, minWidth: 0 }}
                    />
                  </Row>
                )}
                {enabled && (
                  <ExtensionQuoteRows
                    result={result}
                    t={t}
                    lang={lang}
                    showTime={false}
                  />
                )}
              </Card>
            );
          })}
        </View>
      )}
    </View>
  );
};
