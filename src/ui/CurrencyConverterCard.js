import { useMemo, useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Btn, In, M, Row } from "./components";
import { C, Text } from "./theme";
import { defaultSecondaryCurrency } from "../currencies.js";
import { localeOf } from "../i18n.js";
import {
  currencySourceBadge,
  isParallelCurrencySource,
} from "../currency-source.js";
import { currencyRatesFor } from "../currency-converter-core.js";

const code = (value) => String(value || "").toUpperCase();

const formatValue = (value, lang) =>
  Number(value).toLocaleString(localeOf(lang), {
    maximumFractionDigits: 4,
  });

const formatUpdated = (value, lang) => {
  const date = new Date(value || "");
  return Number.isFinite(date.getTime())
    ? date.toLocaleString(localeOf(lang))
    : "";
};

export const CurrencyConverterCard = ({
  extensions = [],
  data = {},
  secondaryCurrency,
  lang,
  t,
}) => {
  const sources = useMemo(
    () => extensions.filter((item) => item?.type === "currency"),
    [extensions],
  );
  const [amount, setAmount] = useState("1");
  const [copied, setCopied] = useState(false);

  const source = sources[0] || null;
  const result = data?.[source?.id];
  const { base, rates } = useMemo(
    () => currencyRatesFor(source, result),
    [source, result],
  );
  const config = source?.config || {};
  const from = code(config.base || config.fiat || base);
  const to = code(
    config.quote ||
      (isParallelCurrencySource(source)
        ? config.asset || "USDT"
        : secondaryCurrency || defaultSecondaryCurrency(from)),
  );
  const parallel = isParallelCurrencySource(source);
  const requestedFiats = [from, to].filter(
    (value) => value && value !== "USDT",
  );
  const resultFiats =
    parallel && result?.rates
      ? Object.keys(result.rates).map(code)
      : Array.isArray(result?.fiats)
        ? result.fiats.map(code)
        : result?.fiat
          ? [code(result.fiat)]
          : [];
  const stale =
    (!!result?.base && code(result.base) !== code(base)) ||
    (!!result?.quote &&
      !!config.quote &&
      code(result.quote) !== code(config.quote)) ||
    (parallel &&
      !!result &&
      requestedFiats.some((value) => !resultFiats.includes(value)));
  const numeric = Number(String(amount).replace(/,/g, ""));
  const fromRate = rates[from];
  const toRate = rates[to];
  const canConvert =
    !stale &&
    Number.isFinite(numeric) &&
    numeric >= 0 &&
    Number(fromRate) > 0 &&
    Number(toRate) > 0;
  const converted = canConvert ? (numeric * toRate) / fromRate : null;
  const updatedAt = stale ? "" : formatUpdated(result?.fetchedAt, lang);

  const copy = async () => {
    if (converted === null) return;
    await Clipboard.setStringAsync(String(converted));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (!source) return null;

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
          t={currencySourceBadge(source, t)}
          s={{
            fontSize: 12,
            fontWeight: "700",
            color: isParallelCurrencySource(source)
              ? C.danger || "#b91c1c"
              : C.mut,
          }}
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
              : `${formatValue(converted, lang)} ${to || ""}`}
          </Text>
          {canConvert && from && to ? (
            <M
              t={`1 ${from} = ${formatValue(toRate / fromRate, lang)} ${to}`}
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
      {isParallelCurrencySource(source) ? (
        <M
          t={t(
            "تنبيه: هذا السعر من سوق موازٍ غير رسمي، وليس سعرًا مصرفيًا رسميًا.",
          )}
          s={{ fontSize: 12, color: C.dangerText || "#b91c1c", marginTop: 8 }}
        />
      ) : null}
    </View>
  );
};
