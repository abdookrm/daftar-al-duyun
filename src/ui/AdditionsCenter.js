import React from "react";
import { ScrollView, TouchableOpacity as T, View } from "react-native";
import { ActionButton } from "./ActionButton";
import { Card, H, M, Metric, Row } from "./components";
import { Icon } from "./Icon";
import { C, G, R, Text } from "./theme";
import { ExtensionsCard } from "./ExtensionsCard";
import { formatAmount } from "../format";

const DebtOverviewCard = ({ summary, t }) => {
  if (!summary) return null;
  const total = Number(summary.total) || 0;
  const toPct = total > 0 ? (Number(summary.to) / total) * 100 : 0;
  return (
    <Card>
      <Row>
        <Text style={{ fontWeight: "800", color: C.tx, fontSize: 16 }}>
          {t("ملخص الديون")}
        </Text>
        <M
          t={t("الزبائن: {n}", { n: summary.contactCount })}
          s={{ fontSize: 11 }}
        />
      </Row>
      <Row s={{ marginTop: 10, gap: 6 }}>
        <Metric
          label={t("لي")}
          value={formatAmount(summary.to, summary.currency)}
          color={G}
          highlight
          t={t}
        />
        <Metric
          label={t("عليّ")}
          value={formatAmount(summary.by, summary.currency)}
          color={R}
          highlight
          t={t}
        />
        <Metric
          label={t("الفرق")}
          value={formatAmount(summary.net, summary.currency)}
          color={C.tx}
          highlight
          t={t}
        />
      </Row>
      <M
        t={t("فرق محاسبي بين المتبقي لي والمتبقي عليّ، وليس عجزاً.")}
        s={{ fontSize: 10, marginTop: 6 }}
      />
      {total > 0 && (
        <View
          style={{
            height: 10,
            borderRadius: 5,
            overflow: "hidden",
            backgroundColor: C.bd,
            marginTop: 12,
            flexDirection: "row",
          }}
        >
          <View style={{ width: `${toPct}%`, backgroundColor: G }} />
          <View style={{ flex: 1, backgroundColor: R }} />
        </View>
      )}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: 10,
          marginTop: 8,
        }}
      >
        <M
          t={t("ديون مفتوحة: {n}", { n: summary.openCount })}
          s={{ fontSize: 11 }}
        />
        <M
          t={t("مسددة: {n}", { n: summary.settledCount })}
          s={{ fontSize: 11 }}
        />
        {!!summary.overdueCount && (
          <M
            t={t("متأخرة: {n}", { n: summary.overdueCount })}
            s={{ fontSize: 11, color: R }}
          />
        )}
      </View>
    </Card>
  );
};

export const AdditionsCenter = ({
  summary,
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
  embedded = false,
}) => {
  const Container = embedded ? View : ScrollView;
  const containerProps = embedded
    ? { style: { padding: 0 } }
    : {
        contentContainerStyle: {
          padding: 16,
          paddingBottom: 96,
          width: "100%",
          maxWidth: 1040,
          alignSelf: "center",
        },
      };
  return (
  <View style={{ flex: 1 }}>
    <Container {...containerProps}>
      {!embedded && <H t={t("الإضافات")} />}
      <DebtOverviewCard summary={summary} t={t} />
      <ExtensionsCard
        catalog={catalog}
        installed={installed}
        data={data}
        busyId={busyId}
        error={error}
        onToggle={onToggle}
        onRefreshAll={onRefreshAll}
        onConfigChange={onConfigChange}
        settings={settings}
        t={t}
        lang={lang}
        installedOnly
        manage={false}
        showRefreshAll={false}
      />
      {embedded && !!onRefreshAll && !!installed?.length && (
        <ActionButton
          label={busyId === "all" ? t("جارٍ…") : t("تحديث كل الإضافات")}
          variant="secondary"
          size="sm"
          onPress={onRefreshAll}
          disabled={!!busyId}
          style={{ alignSelf: "flex-end", minWidth: 150, marginBottom: 8 }}
        />
      )}
    </Container>
    {!embedded && !!onRefreshAll && !!installed?.length && (
      <T
        onPress={busyId ? undefined : onRefreshAll}
        disabled={!!busyId}
        accessibilityRole="button"
        accessibilityLabel={t("تحديث كل الإضافات")}
        style={{
          position: "absolute",
          bottom: 18,
          end: 18,
          width: 58,
          height: 58,
          borderRadius: 29,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: C.pri,
          shadowColor: C.shadow,
          shadowOpacity: C.isDark ? 0.45 : 0.24,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          elevation: 10,
          opacity: busyId ? 0.65 : 1,
        }}
      >
        {busyId ? (
          <Text style={{ color: C.onPri, fontSize: 26, fontWeight: "800" }}>
            …
          </Text>
        ) : (
          <Icon name="refresh" size={26} color={C.onPri} strokeWidth={2} />
        )}
      </T>
    )}
  </View>
  );
};
