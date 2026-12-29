import { useMemo, useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Btn, Dropdown, In, M, Row } from "./components";
import { C, Text } from "./theme";
import { localeOf } from "../i18n.js";
import {
  convertCrypto,
  cryptoAssetsFor,
  cryptoPair,
  cryptoRatesFor,
} from "../crypto-converter-core.js";

const formatValue = (value, lang) =>
  Number(value).toLocaleString(localeOf(lang), {
    maximumFractionDigits: 8,
  });

const formatUpdated = (value, lang) => {
  const date = new Date(value || "");
  return Number.isFinite(date.getTime())
    ? date.toLocaleString(localeOf(lang))
    : "";
};

export const CryptoConverterCard = ({ extension, result, lang, t }) => {
  const [amount, setAmount] = useState("1");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [copied, setCopied] = useState(false);
  const { rates } = useMemo(() => cryptoRatesFor(result), [result]);
  const assets = useMemo(() => cryptoAssetsFor(rates), [rates]);
  const pair = cryptoPair({ available: assets, from, to });
  const options = assets.map((symbol) => [symbol, symbol]);
  const numeric = Number(String(amount).replace(/,/g, ""));
  const stale =
    !!result?.source &&
    !!extension?.provider &&
    result.source !== extension.provider;
  const converted = stale
    ? null
    : convertCrypto(numeric, pair.from, pair.to, rates);
  const updatedAt = stale ? "" : formatUpdated(result?.fetchedAt, lang);

  const pick = (side, value) => {
    if (side === "from") {
      if (value === pair.to) {
        setFrom(value);
        setTo(pair.from);
      } else {
        setFrom(value);
      }
    } else if (value === pair.from) {
      setFrom(pair.to);
      setTo(value);
    } else {
      setTo(value);
    }
  };

  const copy = async () => {
    if (converted === null) return;
    await Clipboard.setStringAsync(String(converted));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View
      style={{
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: C.divider,
      }}
    >
      <Row>
        <Text style={{ flex: 1, fontWeight: "800", color: C.tx }}>
          {t("محول العملات")}
        </Text>
        <M
          t={t("مشفرة")}
          s={{ fontSize: 12, fontWeight: "700", color: C.mut }}
        />
      </Row>
      <View style={{ gap: 8 }}>
        <View>
          <M
            t={t("المبلغ")}
            s={{ fontWeight: "700", color: C.tx, marginBottom: 4 }}
          />
          <In
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            accessibilityLabel={t("المبلغ")}
            placeholder="1"
          />
        </View>
        <Row s={{ gap: 8, alignItems: "flex-end" }}>
          <View style={{ flex: 1, minWidth: 120 }}>
            <M t={t("العملة الأساسية")} s={{ fontSize: 12, marginBottom: 4 }} />
            <Dropdown
              label={pair.from || "—"}
              options={options}
              value={pair.from}
              onSelect={(value) => pick("from", value)}
              accessibilityLabel={t("العملة الأساسية")}
              searchable={options.length > 12}
              searchPlaceholder={t("ابحث عن عملة…")}
              emptyLabel={t("لا توجد نتائج.")}
              s={{ width: "100%" }}
            />
          </View>
          <View style={{ flex: 1, minWidth: 120 }}>
            <M t={t("العملة المقارنة")} s={{ fontSize: 12, marginBottom: 4 }} />
            <Dropdown
              label={pair.to || "—"}
              options={options}
              value={pair.to}
              onSelect={(value) => pick("to", value)}
              accessibilityLabel={t("العملة المقارنة")}
              searchable={options.length > 12}
              searchPlaceholder={t("ابحث عن عملة…")}
              emptyLabel={t("لا توجد نتائج.")}
              s={{ width: "100%" }}
            />
          </View>
        </Row>
        <View
          style={{
            borderRadius: C.radiusSm,
            borderWidth: 1,
            borderColor: C.divider,
            backgroundColor: C.soft,
            padding: 12,
            gap: 4,
          }}
        >
          <M t={t("النتيجة")} s={{ fontSize: 12 }} />
          <Text style={{ color: C.tx, fontSize: 22, fontWeight: "800" }}>
            {converted === null
              ? "—"
              : `${formatValue(converted, lang)} ${pair.to || ""}`}
          </Text>
          {converted !== null && pair.from && pair.to ? (
            <M
              t={`1 ${pair.from} = ${formatValue(
                rates[pair.to] / rates[pair.from],
                lang,
              )} ${pair.to}`}
              s={{ fontSize: 12 }}
            />
          ) : (
            <M
              t={
                stale || !result
                  ? t("جارٍ جلب أسعار المصدر…")
                  : t("المصدر الحالي لا يدعم هذا الزوج.")
              }
              s={{ fontSize: 12 }}
            />
          )}
          {updatedAt ? (
            <M
              t={t("آخر تحديث: {date}", { date: updatedAt })}
              s={{ fontSize: 12 }}
            />
          ) : null}
        </View>
        <Row s={{ gap: 8 }}>
          <Btn
            t={copied ? t("تم النسخ") : t("نسخ النتيجة")}
            c={C.mut}
            on={copy}
            disabled={converted === null}
            s={{ flex: 1 }}
          />
          {!!result?.source ? (
            <M
              t={t("المزود: {provider}", { provider: result.source })}
              s={{ flex: 1, fontSize: 12 }}
            />
          ) : null}
        </Row>
      </View>
    </View>
  );
};
