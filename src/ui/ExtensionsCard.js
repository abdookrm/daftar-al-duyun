import React, { useMemo, useState } from "react";
import { TouchableOpacity as T, View } from "react-native";
import { Btn, Card, M, Row } from "./components";
import { C, G, R, Text, nativeRTL } from "./theme";
import { ExtensionQuoteRows } from "./ExtensionQuotes";

const CATEGORY_ORDER = ["all", "currency", "crypto", "stocks", "commodities", "indices"];
const CATEGORY_LABELS = {
  all: "الكل",
  currency: "عملات",
  crypto: "مشفرة",
  stocks: "أسهم",
  commodities: "سلع",
  indices: "مؤشرات",
};

export const ExtensionsCard = ({
  catalog,
  installed,
  data,
  busyId,
  error,
  onToggle,
  onRefresh,
  t,
  lang,
}) => {
  const [category, setCategory] = useState("all");
  const dir = lang === "en" ? "ltr" : "rtl";
  const chipsDirection =
    (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  const categories = useMemo(() => {
    const present = new Set(
      (catalog || []).map((item) => item.category || item.type),
    );
    return CATEGORY_ORDER.filter(
      (key) => key === "all" || present.has(key),
    );
  }, [catalog]);
  const filtered = useMemo(
    () =>
      (catalog || []).filter(
        (item) =>
          category === "all" || (item.category || item.type) === category,
      ),
    [catalog, category],
  );

  return (
    <Card>
      <Row>
        <Text style={{ fontWeight: "700", color: C.tx }}>{t("الإضافات")}</Text>
        <M
          t={t("المعروض: {n} من {total}", {
            n: installed.length,
            total: (catalog || []).length,
          })}
          s={{ fontSize: 11 }}
        />
      </Row>
      <M
        t={t(
          "اختر الإضافات التي تريد عرضها في الملخص، ويمكنك إخفاؤها في أي وقت. الإضافات بيانات فقط ولا تنفذ كودًا داخل التطبيق.",
        )}
        s={{ marginVertical: 6 }}
      />
      {!catalog && <M t={t("جارٍ تحميل كتالوج الإضافات…")} />}
      {!!catalog && (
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
      {filtered.map((item) => {
        const enabled = installed.includes(item.id);
        const result = data?.[item.id];
        return (
          <View
            key={item.id}
            style={{
              borderTopWidth: 1,
              borderColor: C.bd,
              paddingTop: 10,
              marginTop: 10,
            }}
          >
            <Row>
              <Text
                style={{
                  flex: 1,
                  fontWeight: "700",
                  color: C.tx,
                  textAlign: lang === "ar" ? "right" : "left",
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
              t={t("المزود: {provider}", { provider: item.provider })}
              s={{ fontSize: 10, marginTop: 2 }}
            />
            <Row s={{ gap: 8, marginTop: 8 }}>
              <Btn
                t={
                  enabled
                    ? t("إخفاء من الملخص")
                    : t("عرض في الملخص")
                }
                c={enabled ? C.mut : C.pri}
                on={() => onToggle(item.id, !enabled)}
                s={{ flex: 1 }}
              />
              {enabled && (
                <Btn
                  t={busyId === item.id ? t("جارٍ…") : t("تحديث")}
                  c={G}
                  on={() => onRefresh(item)}
                  disabled={!!busyId}
                  s={{ flex: 1 }}
                />
              )}
            </Row>
            {enabled && (
              <ExtensionQuoteRows result={result} t={t} lang={lang} />
            )}
          </View>
        );
      })}
      {!!catalog && !filtered.length && (
        <M t={t("لا توجد إضافات في هذا التصنيف.")} s={{ marginTop: 8 }} />
      )}
      {!!error && <M t={error} s={{ color: R, marginTop: 8 }} />}
      <M
        t={t(
          "يُحمّل الكتالوج من GitHub. أسعار الأسهم والسلع والمؤشرات عبر Yahoo غير رسمية وقد تتوقف أو تُحجب على الويب.",
        )}
        s={{ fontSize: 10, marginTop: 10 }}
      />
    </Card>
  );
};
