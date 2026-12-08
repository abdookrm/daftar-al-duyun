import React from "react";
import { View } from "react-native";
import { Btn, Card, M, Row } from "./components";
import { C, G, R, Text } from "./theme";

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
  const valueText = (item) => {
    const value = Number(item.value);
    if (!Number.isFinite(value)) return "-";
    const decimals = Math.abs(value) < 1 ? 4 : Math.abs(value) < 100 ? 2 : 0;
    return `${value.toLocaleString("en-US", {
      maximumFractionDigits: decimals,
    })} ${item.unit || ""}`.trim();
  };
  return (
    <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>{t("الإضافات")}</Text>
      <M
        t={t(
          "كتالوج إضافات مجانية مفتوحة المصدر لأسعار العملات والعملات المشفرة والأسهم. الإضافات بيانات فقط ولا تنفذ كودًا داخل التطبيق.",
        )}
        s={{ marginVertical: 6 }}
      />
      {!catalog && <M t={t("جارٍ تحميل كتالوج الإضافات…")} />}
      {(catalog || []).map((item) => {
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
                t={enabled ? t("إزالة") : t("تثبيت")}
                c={enabled ? C.mut : C.pri}
                on={() => onToggle(item.id, !enabled)}
                s={{ flex: 1 }}
              />
              {enabled && (
                <Btn
                  t={busyId === item.id ? t("جارٍ…") : t("تحديث")}
                  c={G}
                  on={() => onRefresh(item)}
                  s={{ flex: 1 }}
                />
              )}
            </Row>
            {!!result && (
              <View style={{ marginTop: 8 }}>
                {result.items.map((quote) => {
                  const change = Number(quote.change);
                  const hasChange =
                    quote.change !== null &&
                    quote.change !== undefined &&
                    Number.isFinite(change);
                  return (
                    <Row
                      key={`${item.id}-${quote.label}`}
                      s={{
                        paddingVertical: 3,
                        borderTopWidth: 1,
                        borderColor: C.bd,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: C.tx, fontWeight: "700" }}>
                          {quote.label}
                        </Text>
                        <M t={quote.name} s={{ fontSize: 10 }} />
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={{ color: C.tx, fontWeight: "700" }}>
                          {valueText(quote)}
                        </Text>
                        {hasChange && (
                          <M
                            t={`${change >= 0 ? "+" : ""}${change.toFixed(2)}%`}
                            s={{ color: change >= 0 ? G : R, fontSize: 10 }}
                          />
                        )}
                      </View>
                    </Row>
                  );
                })}
                <M
                  t={t("آخر تحديث: {time}", {
                    time: new Date(result.fetchedAt).toLocaleTimeString(
                      lang === "ar" ? "ar" : "en",
                      { hour: "2-digit", minute: "2-digit" },
                    ),
                  })}
                  s={{ fontSize: 10, marginTop: 4 }}
                />
              </View>
            )}
          </View>
        );
      })}
      {!!error && <M t={error} s={{ color: R, marginTop: 8 }} />}
      <M
        t={t(
          "يُحمّل الكتالوج من GitHub. أسعار الأسهم عبر Yahoo غير رسمية وقد تتوقف أو تُحجب على الويب.",
        )}
        s={{ fontSize: 10, marginTop: 10 }}
      />
    </Card>
  );
};

