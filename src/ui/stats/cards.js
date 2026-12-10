import React, { useState } from "react";
import { ScrollView, TouchableOpacity as T, View } from "react-native";
import { M, Row } from "../components";
import { C, G, R, Text, dataColor } from "../theme";
import { dateLabel } from "../../format.js";
import {
  StatBox,
  Chip,
  Section,
  MiniBar,
  Money,
  colorOf,
  pctText,
  round,
} from "./primitives.js";

export const SideCard = ({ side, stats, active, onPress, money, t }) => {
  const color = side === "to" ? G : R;
  const label = side === "to" ? t("لي") : t("عليّ");
  const change = stats.balance.change;
  return (
    <T
      onPress={onPress}
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: active ? C.soft : C.card,
        borderWidth: 2,
        borderColor: active ? color : C.bd,
        borderRadius: C.radius,
        padding: 12,
      }}
    >
      <Row>
        <M t={label} s={{ color, fontWeight: "800", fontSize: 13 }} />
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: color,
          }}
        />
      </Row>
      <Money value={stats.balance.closing} color={color} money={money} style={{ fontSize: 20, marginTop: 4 }} />
      <M
        t={t("التغير {value}", { value: money(change) })}
        s={{ color: colorOf(change), fontSize: 11, marginTop: 2 }}
      />
      <Row s={{ marginTop: 8 }}>
        <M t={t("{n} عملية", { n: stats.movement.operationCount })} s={{ fontSize: 10 }} />
        <M t={t("نشاط {pct}", { pct: pctText(stats.rates.activityRatio) })} s={{ fontSize: 10 }} />
      </Row>
    </T>
  );
};

export const BalanceCard = ({ stats, money, t, onDetails }) => {
  const balanceAdditions = Number(stats.movement.balanceAdditions);
  const additions = Number.isFinite(balanceAdditions)
    ? balanceAdditions
    : stats.movement.additions;
  const writeOffs = Math.max(
    0,
    Number(stats.movement.writtenOffDebts) || 0,
  );
  const max = Math.max(
    1,
    stats.balance.opening,
    additions,
    stats.movement.reductions,
    writeOffs,
    stats.balance.closing,
  );
  const rows = [
    [t("رصيد بداية الفترة"), stats.balance.opening, C.mut, false],
    [t("إجمالي الإضافات"), additions, C.flowAdd, false],
    [t("الخصومات والدفعات"), -stats.movement.reductions, C.flowReduce, true],
    ...(writeOffs ? [[t("ديون معدومة"), -writeOffs, C.mut, true]] : []),
    [t("رصيد نهاية الفترة"), stats.balance.closing, stats.side === "to" ? G : R, false],
  ];
  return (
    <Section
      title={t("حركة الرصيد")}
      subtitle={t("بداية + إضافات (شاملة المعدومة) − خصومات − ديون معدومة = نهاية، دون دمج «لي» مع «عليّ».")}
      action={{ label: t("تفاصيل الفترة"), on: onDetails }}
      t={t}
    >
      {rows.map(([label, value, color, negative], index) => (
        <View key={label} style={{ marginTop: index ? 9 : 0 }}>
          <Row>
            <M t={label} s={{ fontSize: 11 }} />
            <Money
              value={value}
              color={color}
              money={money}
              style={{ fontSize: 13 }}
            />
          </Row>
          <MiniBar
            value={Math.abs(value)}
            max={max}
            color={negative ? R : color}
            height={6}
          />
        </View>
      ))}
      <Row
        s={{
          marginTop: 12,
          paddingTop: 10,
          borderTopWidth: 1,
          borderColor: C.bd,
        }}
      >
        <M t={t("صافي التغير")} />
        <Money
          value={stats.balance.change}
          color={colorOf(stats.balance.change)}
          money={money}
          style={{ fontSize: 14 }}
        />
      </Row>
      <Row s={{ marginTop: 4 }}>
        <M t={t("مقارنة بالفترة السابقة")} s={{ fontSize: 10 }} />
        <M
          t={t("{value} · {pct}", {
            value: money(stats.compare.volume.delta),
            pct:
              stats.compare.volume.pct == null
                ? t("جديد")
                : pctText(stats.compare.volume.pct),
          })}
          s={{
            fontSize: 10,
            color: colorOf(stats.compare.volume.delta),
          }}
        />
      </Row>
    </Section>
  );
};

export const SeriesChart = ({ stats, money, t, onDetails }) => {
  const data = stats.series || [];
  const [selected, setSelected] = useState(null);
  const max = Math.sqrt(
    Math.max(
      1,
      ...data.map((point) => Math.max(point.additions, point.reductions)),
    ),
  );
  const barHeight = (value) =>
    Math.max(1, (Math.sqrt(Math.max(0, value)) / max) * 110);
  const step = data.length > 20 ? 5 : data.length > 12 ? 3 : 1;
  const barWidth = data.length > 24 ? 3 : data.length > 14 ? 4 : 5;
  const labelOf = (point) => {
    const key = String(point.label || "");
    if (point.unit === "year") return key.slice(0, 4);
    if (point.unit === "month") return key.slice(5, 7);
    return key.slice(8, 10);
  };
  return (
    <Section
      title={t("اتجاه الحركة")}
      subtitle={t("الإضافات والخصومات خلال الفترة المختارة.")}
      action={{ label: t("عرض النافذة"), on: onDetails }}
      t={t}
    >
      <M
        t={t(
          "مقياس جذري يقلل تأثير القيم الشاذة، واضغط على أي عمود لعرض القيمة الحقيقية.",
        )}
        s={{ fontSize: 10, marginTop: -4, marginBottom: 4 }}
      />
      <View
        style={{
          height: 150,
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 2,
        }}
      >
        {data.map((point, index) => (
          <T
            key={`${point.key}-${index}`}
            onPress={() => setSelected(selected === index ? null : index)}
            accessibilityRole="button"
            style={{
              flex: 1,
              minWidth: 0,
              alignItems: "center",
              justifyContent: "flex-end",
              backgroundColor: selected === index ? C.soft : "transparent",
              borderRadius: 4,
              paddingTop: 2,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 1,
                height: 118,
              }}
            >
              <View
                style={{
                  width: barWidth,
                  height: barHeight(point.additions),
                  backgroundColor: C.flowAdd,
                  borderRadius: 2,
                }}
              />
              <View
                style={{
                  width: barWidth,
                  height: barHeight(point.reductions),
                  backgroundColor: C.flowReduce,
                  borderRadius: 2,
                }}
              />
            </View>
            {index % step === 0 && (
              <M t={labelOf(point)} s={{ fontSize: 8, marginTop: 3 }} />
            )}
          </T>
        ))}
      </View>
      {selected !== null && data[selected] && (
        <Row
          s={{
            marginTop: 6,
            padding: 7,
            borderRadius: 8,
            backgroundColor: C.soft,
          }}
        >
          <M
            t={dateLabel(data[selected].start)}
            s={{ fontSize: 10, color: C.tx, fontWeight: "700" }}
          />
          <M
            t={t("إضافات {a} · خصومات {r}", {
              a: money(data[selected].additions),
              r: money(data[selected].reductions),
            })}
            s={{ fontSize: 10 }}
          />
        </Row>
      )}
      <Row s={{ marginTop: 8 }}>
        <Row s={{ gap: 5 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: C.flowAdd }} />
          <M t={t("إضافات")} s={{ fontSize: 10 }} />
        </Row>
        <Row s={{ gap: 5 }}>
          <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: C.flowReduce }} />
          <M t={t("خصومات")} s={{ fontSize: 10 }} />
        </Row>
        <M
          t={t("آخر رصيد: {value}", { value: money(stats.balance.closing) })}
          s={{ fontSize: 10 }}
        />
      </Row>
    </Section>
  );
};

export const Matrix = ({ matrix, t, money }) => {
  const columns = [
    ["day", t("يومي")],
    ["week", t("أسبوعي")],
    ["month", t("شهري")],
    ["year", t("سنوي")],
  ];
  const rows = [
    ["operations", t("عدد العمليات"), (stats) => String(stats.movement.operationCount)],
    ["avg", t("متوسط العملية"), (stats) => money(stats.rates.avgOperation)],
    ["median", t("الوسيط"), (stats) => money(stats.rates.medianOperation)],
    ["perDay", t("متوسط اليوم"), (stats) => money(stats.rates.avgPerCalendarDay)],
    ["perActive", t("متوسط اليوم النشط"), (stats) => money(stats.rates.avgPerActiveDay)],
    ["activity", t("نسبة الأيام النشطة"), (stats) => pctText(stats.rates.activityRatio)],
    ["collection", t("معدل التحصيل"), (stats) => pctText(stats.rates.collectionRate)],
    ["settlement", t("معدل السداد"), (stats) => pctText(stats.rates.settlementRate)],
    ["perCustomer", t("عمليات / زبون"), (stats) => String(round(stats.rates.avgOpsPerCustomer))],
  ];
  return (
    <Section
      title={t("مصفوفة المعدلات")}
      subtitle={t("نفس المؤشرات عبر الفترات الأربع، للفترة المختارة.")}
      t={t}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ minWidth: 540 }}>
          <Row
            s={{
              paddingBottom: 7,
              borderBottomWidth: 1,
              borderColor: C.bd,
            }}
          >
            <M t={t("المؤشر")} s={{ width: 150, fontWeight: "800" }} />
            {columns.map(([key, label]) => (
              <M
                key={key}
                t={label}
                s={{ flex: 1, minWidth: 86, textAlign: "center", fontWeight: "800" }}
              />
            ))}
          </Row>
          {rows.map(([key, label, value]) => (
            <Row
              key={key}
              s={{
                paddingVertical: 7,
                borderBottomWidth: 1,
                borderColor: C.bd,
              }}
            >
              <M t={label} s={{ width: 150, fontSize: 11 }} />
              {columns.map(([period]) => (
                <Text
                  key={period}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    flex: 1,
                    minWidth: 86,
                    textAlign: "center",
                    color: C.tx,
                    fontSize: 11,
                    fontWeight: "700",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {value(matrix[period])}
                </Text>
              ))}
            </Row>
          ))}
        </View>
      </ScrollView>
    </Section>
  );
};

export const BucketRows = ({
  rows,
  money,
  t,
  lang,
  showFrequency = false,
}) => {
  const max = Math.max(1, ...rows.map((row) => (showFrequency ? row.customers : row.total)));
  return rows.map((row, index) => (
    <View key={row.id} style={{ marginTop: index ? 9 : 0 }}>
      <Row>
        <M
          t={t(row.label?.[lang === "en" ? "en" : "ar"] || row.label?.ar || "")}
          s={{ fontSize: 11, color: C.tx, fontWeight: "700" }}
        />
        <Text
          style={{
            color: C.tx,
            fontSize: 11,
            fontWeight: "700",
            fontVariant: ["tabular-nums"],
          }}
        >
          {showFrequency
            ? t("{n} زبون", { n: row.customers })
            : `${row.count} · ${money(row.total)}`}
        </Text>
      </Row>
      <MiniBar
        value={showFrequency ? row.customers : row.total}
        max={max}
        color={dataColor(index)}
        height={5}
      />
      {!showFrequency && (
        <M
          t={t("المتوسط {avg} · {pct} من المبالغ", {
            avg: money(row.average),
            pct: pctText(row.share),
          })}
          s={{ fontSize: 9, marginTop: 2 }}
        />
      )}
    </View>
  ));
};

export const AgingRows = ({ aging, money, t, onSelect }) => {
  const colors = [C.success, C.warning, C.chart?.[3] || C.info, C.danger];
  return (
    <>
      {aging.rows.map((row, index) => {
        const content = (
          <>
            <Row>
              <M
                t={t(row.label.ar)}
                s={{ fontSize: 11, color: C.tx, fontWeight: "700" }}
              />
              <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
                {money(row.amount)}
              </Text>
            </Row>
            <MiniBar
              value={row.amount}
              max={Math.max(1, aging.openAmount)}
              color={colors[Math.min(index, colors.length - 1)]}
              height={5}
            />
            <M
              t={t("{n} دين · {c} زبون · {pct}", {
                n: row.count,
                c: row.customers,
                pct: pctText(row.share),
              })}
              s={{ fontSize: 9, marginTop: 2 }}
            />
          </>
        );
        return onSelect ? (
          <T
            key={row.id}
            onPress={() => onSelect(row)}
            style={{ marginTop: index ? 8 : 0 }}
            accessibilityRole="button"
          >
            {content}
          </T>
        ) : (
          <View key={row.id} style={{ marginTop: index ? 8 : 0 }}>
            {content}
          </View>
        );
      })}
      <Row s={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: C.bd }}>
        <M t={t("المتأخرات")} s={{ color: R, fontWeight: "700" }} />
        <Text style={{ color: R, fontWeight: "800", fontSize: 12 }}>
          {money(aging.overdueAmount)}
        </Text>
      </Row>
    </>
  );
};

export const CustomerRows = ({ customers, money, t, showRest = true }) => (
  <>
    {customers.top.map((customer) => (
      <Row
        key={String(customer.id)}
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
          >
            {customer.name || t("زبون محذوف")}
          </Text>
          <M
            t={t("{n} عملية · رصيد {balance}", {
              n: customer.operations,
              balance: money(customer.balance),
            })}
            s={{ fontSize: 10 }}
          />
        </View>
        <View style={{ alignItems: "flex-end", marginStart: 8 }}>
          <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
            {money(customer.activity)}
          </Text>
          <M
            t={t("ديون {d} · دفعات {p}", {
              d: money(customer.newDebts),
              p: money(customer.payments),
            })}
            s={{ fontSize: 9 }}
          />
        </View>
      </Row>
    ))}
    {showRest && customers.rest.count > 0 && (
      <Row
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <Row s={{ flex: 1, minWidth: 0, gap: 4 }}>
          <M t={t("بقية الزبائن")} />
          <Text style={{ color: C.mut, fontSize: 12 }}>
            {`\u200F(${customers.rest.count})\u200F`}
          </Text>
        </Row>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
          {money(customers.rest.activity)}
        </Text>
      </Row>
    )}
    {!customers.top.length && (
      <M t={t("لا توجد حركة في هذه الفترة.")} s={{ marginTop: 8 }} />
    )}
  </>
);

export const TransactionRows = ({ transactions, money, t, lang }) => (
  <>
    {transactions.top.map((row, index) => (
      <Row
        key={`${row.kind}-${row.id}-${index}`}
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
          >
            {row.customer || t("زبون محذوف")} ·{" "}
            {row.kind === "debt" ? t("دين") : t("دفعة")}
          </Text>
          <M
            t={`${dateLabel(row.date)}${row.description ? ` · ${row.description}` : ""}`}
            s={{ fontSize: 9 }}
          />
        </View>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
          {money(row.amount)}
        </Text>
      </Row>
    ))}
    {transactions.rest.count > 0 && (
      <Row
        s={{
          paddingVertical: 7,
          borderTopWidth: 1,
          borderColor: C.bd,
          marginTop: 4,
        }}
      >
        <Row s={{ flex: 1, minWidth: 0, gap: 4 }}>
          <M t={t("بقية العمليات")} />
          <Text style={{ color: C.mut, fontSize: 12 }}>
            {`\u200F(${transactions.rest.count})\u200F`}
          </Text>
        </Row>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 11 }}>
          {money(transactions.rest.amount)}
        </Text>
      </Row>
    )}
    {!transactions.top.length && (
      <M t={t("لا توجد عمليات في هذه الفترة.")} s={{ marginTop: 8 }} />
    )}
  </>
);
