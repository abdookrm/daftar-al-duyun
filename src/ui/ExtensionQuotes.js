import React from "react";
import { View } from "react-native";
import { Btn, M, Panel, Row } from "./components";
import { C, G, R, Text } from "./theme";

const valueText = (item) => {
  const value = Number(item.value);
  if (!Number.isFinite(value)) return "-";
  const decimals = Math.abs(value) < 1 ? 4 : Math.abs(value) < 100 ? 2 : 0;
  return `${value.toLocaleString("en-US", {
    maximumFractionDigits: decimals,
  })} ${item.unit || ""}`.trim();
};

export const ExtensionQuoteRows = ({
  result,
  t,
  lang,
  showTime = true,
}) => {
  if (!result) {
    return (
      <M
        t={t("لم يتم تحديث هذه الإضافة بعد.")}
        s={{ fontSize: 10, marginTop: 4 }}
      />
    );
  }
  if (!result.items?.length) {
    return (
      <M
        t={t("لا توجد بيانات متاحة لهذه الإضافة الآن.")}
        s={{ fontSize: 10, marginTop: 4 }}
      />
    );
  }
  return (
    <View style={{ marginTop: 6 }}>
      {result.items.map((quote, index) => {
        const change = Number(quote.change);
        const hasChange =
          quote.change !== null &&
          quote.change !== undefined &&
          Number.isFinite(change);
        return (
          <Row
            key={`${result.fetchedAt}-${quote.label}-${quote.name || ""}-${index}`}
            s={{
              paddingVertical: 3,
              borderTopWidth: 1,
              borderColor: C.bd,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: C.tx, fontWeight: "700" }}>
                {quote.label}
              </Text>
              {!!quote.name && quote.name !== quote.label && (
                <M t={quote.name} s={{ fontSize: 10 }} />
              )}
            </View>
            <View style={{ alignItems: "flex-end", marginStart: 8 }}>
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
      {showTime && (
        <M
          t={t("آخر تحديث: {time}", {
            time: new Date(result.fetchedAt).toLocaleTimeString(
              lang === "ar" ? "ar" : "en",
              { hour: "2-digit", minute: "2-digit" },
            ),
          })}
          s={{ fontSize: 10, marginTop: 4 }}
        />
      )}
    </View>
  );
};

export const ExtensionQuotes = ({
  extensions,
  data,
  busyId,
  error,
  onRefresh,
  t,
  lang,
}) => {
  if (!extensions?.length) return null;
  return (
    <Panel s={{ marginTop: 12 }}>
      <Row>
        <Text style={{ fontWeight: "700", color: C.tx }}>
          {t("مؤشرات الإضافات")}
        </Text>
        <Btn
          t={busyId ? t("جارٍ…") : t("تحديث")}
          c={C.mut}
          on={onRefresh}
          disabled={!!busyId}
          s={{ padding: 8 }}
        />
      </Row>
      <M
        t={t("إضافات اخترتها من الإعدادات. اضغط تحديث لجلب أحدث الأسعار.")}
        s={{ marginTop: 4, marginBottom: 2 }}
      />
      {extensions.map((extension) => (
        <View
          key={extension.id}
          style={{
            borderTopWidth: 1,
            borderColor: C.bd,
            paddingTop: 8,
            marginTop: 8,
          }}
        >
          <Row>
            <Text style={{ flex: 1, fontWeight: "700", color: C.tx }}>
              {lang === "ar" ? extension.nameAr : extension.name}
            </Text>
            <M
              t={data?.[extension.id]?.source || extension.provider}
              s={{ fontSize: 10 }}
            />
          </Row>
          <ExtensionQuoteRows
            result={data?.[extension.id]}
            t={t}
            lang={lang}
          />
        </View>
      ))}
      {!!error && <M t={error} s={{ color: R, marginTop: 8 }} />}
    </Panel>
  );
};
