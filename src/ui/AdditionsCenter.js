import React from "react";
import { ScrollView, View } from "react-native";
import { Card, H, M, Metric, Row } from "./components";
import { C, G, R, Text } from "./theme";
import { ExtensionsCard } from "./ExtensionsCard";
import { formatAmount } from "../format";

const DebtOverviewCard = ({ summary, t }) => {
  if (!summary) return null;
  const total = Number(summary.total) || 0;
  const toPct = total > 0 ? (Number(summary.to) / total) * 100 : 0;
  const netColor = Number(summary.net) >= 0 ? G : R;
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
          label={t("الصافي")}
          value={formatAmount(summary.net, summary.currency)}
          color={netColor}
          highlight
          t={t}
        />
      </Row>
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
  onRefresh,
  onRefreshAll,
  onConfigChange,
  settings,
  t,
  lang,
}) => (
  <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }}>
    <H t={t("الإضافات")} />
    <DebtOverviewCard summary={summary} t={t} />
    <ExtensionsCard
      catalog={catalog}
      installed={installed}
      data={data}
      busyId={busyId}
      error={error}
      onToggle={onToggle}
      onRefresh={onRefresh}
      onRefreshAll={onRefreshAll}
      onConfigChange={onConfigChange}
      settings={settings}
      t={t}
      lang={lang}
      installedOnly
      manage={false}
    />
  </ScrollView>
);
