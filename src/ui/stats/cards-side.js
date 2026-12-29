import { TouchableOpacity as T, View } from "react-native";
import { M, Row } from "../components";
import { C, G, R } from "../theme";
import { Section, MiniBar, Money, colorOf, pctText } from "./primitives.js";

export const SideCard = ({
  side,
  stats,
  active,
  onPress,
  money,
  t,
  parallel,
}) => {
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
      <Money
        value={stats.balance.closing}
        color={color}
        money={money}
        style={{ fontSize: 20, marginTop: 4 }}
      />
      {!!parallel?.enabled && (
        <M
          t={parallel.text(stats.balance.closing)}
          s={{ fontSize: 12, color: C.mut, marginTop: 4 }}
        />
      )}
      <M
        t={t("التغير {value}", { value: money(change) })}
        s={{ color: colorOf(change), fontSize: 12, marginTop: 4 }}
      />
      <Row s={{ marginTop: 8 }}>
        <M
          t={t("{n} عملية", { n: stats.movement.operationCount })}
          s={{ fontSize: 12 }}
        />
        <M
          t={t("نشاط {pct}", { pct: pctText(stats.rates.activityRatio) })}
          s={{ fontSize: 12 }}
        />
      </Row>
    </T>
  );
};

export const BalanceCard = ({ stats, money, t, onDetails, parallel }) => {
  const balanceAdditions = Number(stats.movement.balanceAdditions);
  const additions = Number.isFinite(balanceAdditions)
    ? balanceAdditions
    : stats.movement.additions;
  const writeOffs = Math.max(0, Number(stats.movement.writtenOffDebts) || 0);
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
    [
      t("رصيد نهاية الفترة"),
      stats.balance.closing,
      stats.side === "to" ? G : R,
      false,
    ],
  ];
  return (
    <Section
      title={t("حركة الرصيد")}
      subtitle={t(
        "بداية + إضافات (شاملة المعدومة) − خصومات − ديون معدومة = نهاية، دون دمج «لي» مع «عليّ».",
      )}
      action={{ label: t("تفاصيل الفترة"), on: onDetails }}
      t={t}
    >
      {rows.map(([label, value, color, negative], index) => (
        <View key={label} style={{ marginTop: index ? 9 : 0 }}>
          <Row>
            <M t={label} s={{ fontSize: 12 }} />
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
      {!!parallel?.enabled && (
        <M
          t={t("رصيد النهاية بالسوق الموازي: {value}", {
            value: parallel.text(stats.balance.closing),
          })}
          s={{ fontSize: 12, marginTop: 4 }}
        />
      )}
      <Row
        s={{
          marginTop: 12,
          paddingTop: 12,
          borderTopWidth: 1,
          borderColor: C.divider,
        }}
      >
        <M t={t("تغير الفترة")} />
        <Money
          value={stats.balance.change}
          color={C.tx}
          money={money}
          style={{ fontSize: 13 }}
        />
      </Row>
      <Row s={{ marginTop: 4 }}>
        <M t={t("مقارنة بالفترة السابقة")} s={{ fontSize: 12 }} />
        <M
          t={t("{value} · {pct}", {
            value: money(stats.compare.volume.delta),
            pct:
              stats.compare.volume.pct == null
                ? t("جديد")
                : pctText(stats.compare.volume.pct),
          })}
          s={{
            fontSize: 12,
            color: colorOf(stats.compare.volume.delta),
          }}
        />
      </Row>
    </Section>
  );
};
