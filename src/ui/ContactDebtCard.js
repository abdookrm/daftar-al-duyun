import React from "react";
import { View } from "react-native";
import { dateLabel } from "../format";
import { Card, M, Row } from "./components";
import { col } from "./helpers";
import { C, Text } from "./theme";

export const ContactDebtCard = ({ d, bal, sg, money, t, onPress }) => (
  <Card on={onPress} s={{ marginBottom: 8 }}>
    <Row>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: "700", color: C.tx }}>
          {d.desc || t("حساب بدون وصف")}
        </Text>
        <M
          t={`${d.debtor ? t("لي عند الزبون") : t("عليّ للزبون")} · ${dateLabel(d.di)} · ${dateLabel(d.due)}`}
        />
        {d.writeOff ? (
          <M t={t("معدوم · {reason}", { reason: d.writeOff.reason || "" })} />
        ) : d.settled ? (
          <M t={t("✔ مسدّد")} />
        ) : Math.abs(bal(d)) < 0.005 ? (
          <M t={t("مصفرة")} />
        ) : null}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Text style={{ color: col(sg(d)), fontWeight: "700" }}>
          {money(sg(d))}
        </Text>
        <M t={t("اضغط لعرض العمليات")} />
      </View>
    </Row>
  </Card>
);
