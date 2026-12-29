import { TouchableOpacity as T, View } from "react-native";
import { M, Row } from "../components";
import { C, R, Text, dataColor } from "../theme";
import { dateLabel } from "../../format.js";
import { MiniBar, pctText } from "./primitives.js";

export const BucketRows = ({ rows, money, t, lang, showFrequency = false }) => {
  const max = Math.max(
    1,
    ...rows.map((row) => (showFrequency ? row.customers : row.total)),
  );
  return rows.map((row, index) => (
    <View key={row.id} style={{ marginTop: index ? 9 : 0 }}>
      <Row>
        <M
          t={t(row.label?.[lang === "ar" ? "ar" : "en"] || row.label?.ar || "")}
          s={{ fontSize: 12, color: C.tx, fontWeight: "700" }}
        />
        <Text
          style={{
            color: C.tx,
            fontSize: 12,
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
          s={{ fontSize: 12, marginTop: 4 }}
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
                s={{ fontSize: 12, color: C.tx, fontWeight: "700" }}
              />
              <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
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
              s={{ fontSize: 12, marginTop: 4 }}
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
      <Row
        s={{
          marginTop: 12,
          paddingTop: 8,
          borderTopWidth: 1,
          borderColor: C.divider,
        }}
      >
        <M t={t("المتأخرات")} s={{ color: R, fontWeight: "700" }} />
        <Text style={{ color: R, fontWeight: "800", fontSize: 13 }}>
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
          paddingVertical: 8,
          borderTopWidth: 1,
          borderColor: C.divider,
          marginTop: 4,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{ color: C.tx, fontWeight: "700", fontSize: 13 }}
          >
            {customer.name || t("زبون محذوف")}
          </Text>
          <M
            t={t("{n} عملية · رصيد {balance}", {
              n: customer.operations,
              balance: money(customer.balance),
            })}
            s={{ fontSize: 12 }}
          />
        </View>
        <View style={{ alignItems: "flex-end", marginStart: 8 }}>
          <Text style={{ color: C.tx, fontWeight: "700", fontSize: 13 }}>
            {money(customer.activity)}
          </Text>
          <M
            t={t("ديون {d} · دفعات {p}", {
              d: money(customer.newDebts),
              p: money(customer.payments),
            })}
            s={{ fontSize: 12 }}
          />
        </View>
      </Row>
    ))}
    {showRest && customers.rest.count > 0 && (
      <Row
        s={{
          paddingVertical: 8,
          borderTopWidth: 1,
          borderColor: C.divider,
          marginTop: 4,
        }}
      >
        <Row s={{ flex: 1, minWidth: 0, gap: 4 }}>
          <M t={t("بقية الزبائن")} />
          <Text style={{ color: C.mut, fontSize: 13 }}>
            {`\u200F(${customers.rest.count})\u200F`}
          </Text>
        </Row>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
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
          paddingVertical: 8,
          borderTopWidth: 1,
          borderColor: C.divider,
          marginTop: 4,
        }}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{ color: C.tx, fontWeight: "700", fontSize: 13 }}
          >
            {row.customer || t("زبون محذوف")} ·{" "}
            {row.kind === "debt" ? t("دين") : t("دفعة")}
          </Text>
          <M
            t={`${dateLabel(row.date)}${row.description ? ` · ${row.description}` : ""}`}
            s={{ fontSize: 12 }}
          />
        </View>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 13 }}>
          {money(row.amount)}
        </Text>
      </Row>
    ))}
    {transactions.rest.count > 0 && (
      <Row
        s={{
          paddingVertical: 8,
          borderTopWidth: 1,
          borderColor: C.divider,
          marginTop: 4,
        }}
      >
        <Row s={{ flex: 1, minWidth: 0, gap: 4 }}>
          <M t={t("بقية العمليات")} />
          <Text style={{ color: C.mut, fontSize: 13 }}>
            {`\u200F(${transactions.rest.count})\u200F`}
          </Text>
        </Row>
        <Text style={{ color: C.tx, fontWeight: "700", fontSize: 12 }}>
          {money(transactions.rest.amount)}
        </Text>
      </Row>
    )}
    {!transactions.top.length && (
      <M t={t("لا توجد عمليات في هذه الفترة.")} s={{ marginTop: 8 }} />
    )}
  </>
);
