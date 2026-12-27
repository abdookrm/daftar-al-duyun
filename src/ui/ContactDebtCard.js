import { useContext } from "react";
import { View } from "react-native";
import { dateLabel } from "../format";
import { parallelAllEnabled } from "../live-stats-core.js";
import { Card, M, Row } from "./components";
import { col } from "./helpers";
import { joinBidi } from "./direction.js";
import {
  C,
  DirContext,
  Text,
  alignEndOf,
  textAlignEndOf,
  textAlignOf,
} from "./theme";
import { LiveShareBar, ParallelAmount } from "./LiveStats";

export const ContactDebtCard = ({
  d,
  bal,
  sg,
  money,
  t,
  liveStats,
  share,
  parallelMoney,
  onPress,
}) => {
  const dir = useContext(DirContext);
  return (
    <Card on={onPress} s={{ marginBottom: 8 }}>
      <Row>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={2}
            style={{
              fontWeight: "700",
              color: C.tx,
              textAlign: textAlignOf(dir),
            }}
          >
            {d.desc || t("حساب بدون وصف")}
          </Text>
          <M
            t={joinBidi([
              d.debtor ? t("لي عند الزبون") : t("عليّ للزبون"),
              dateLabel(d.di),
              dateLabel(d.due),
            ])}
          />
          {d.writeOff ? (
            <M t={t("معدوم · {reason}", { reason: d.writeOff.reason || "" })} />
          ) : d.settled ? (
            <M t={t("✔ مسدّد")} />
          ) : Math.abs(bal(d)) < 0.005 ? (
            <M t={t("مصفرة")} />
          ) : null}
        </View>
        <View
          style={{
            alignItems: alignEndOf(dir),
            maxWidth: "55%",
          }}
        >
          <Text style={{ color: col(sg(d)), fontWeight: "700" }}>
            {money(sg(d))}
          </Text>
          {parallelAllEnabled(liveStats) && (
            <ParallelAmount
              text={parallelMoney(sg(d))}
              size={11}
              style={{ textAlign: textAlignEndOf(dir) }}
            />
          )}
          <M t={t("اضغط لعرض العمليات")} />
        </View>
      </Row>
      {liveStats?.enabled && !!share && (
        <LiveShareBar
          ratio={share.ratio}
          color={col(sg(d))}
          dir={dir}
          label={t("{pct}% من إجمالي الزبون", { pct: share.pct })}
        />
      )}
    </Card>
  );
};
