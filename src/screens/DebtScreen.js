import { ActionButton, ButtonRow } from "../ui/ActionButton";
import { Btn, Card, M, Row } from "../ui/components";
import { Icon } from "../ui/Icon";
import { C, R, Text, rowDirectionOf, textAlignOf } from "../ui/theme";
import { FlatList, TouchableOpacity as T, View } from "react-native";
import { col } from "../ui/helpers";
import { dateLabel } from "../format";
import { parallelAllEnabled } from "../live-stats-core.js";
import { ParallelAmount } from "../ui/LiveStats";

export const DebtScreen = ({ ctx }) => {
  const {
    CM,
    addPayment,
    cn,
    dbt,
    debtPays,
    delDebt,
    dir,
    liveStats,
    money,
    parallelMoney,
    setM,
    setSub,
    settleDebt,
    sg,
    t,
    txMeta,
    writeOffDebt,
  } = ctx;
  return (
    dbt && (
      <View style={{ flex: 1 }}>
        <View style={{ padding: 16, paddingBottom: 8 }}>
          <Row>
            <Btn
              t={t("رجوع")}
              icon={dir === "rtl" ? "arrowRight" : "arrowLeft"}
              iconSize={15}
              c={C.mut}
              on={() => setSub(dbt.c ? { k: "contact", id: dbt.c } : null)}
            />
            <Btn
              t={t("تعديل")}
              c={C.mut}
              on={() =>
                setM({
                  k: "debt",
                  id: dbt.id,
                  init: {
                    c: dbt.c,
                    name: cn(dbt),
                    ph: String(CM[dbt.c]?.ph || ""),
                    debtor: dbt.debtor,
                    desc: dbt.desc,
                    cat: dbt.cat,
                    ao: dbt.ao,
                    di: dbt.di,
                    due: dbt.due,
                  },
                })
              }
            />
          </Row>
          <T onPress={() => setSub({ k: "contact", id: dbt.c })}>
            <View
              style={{
                flexDirection: rowDirectionOf(dir),
                alignItems: "center",
                gap: 4,
                marginTop: 12,
              }}
            >
              <Text
                numberOfLines={2}
                style={{
                  flexShrink: 1,
                  minWidth: 0,
                  fontSize: 20,
                  fontWeight: "700",
                  color: C.tx,
                  textAlign: textAlignOf(dir),
                }}
              >
                {cn(dbt)}
              </Text>
              <Icon
                name={dir === "rtl" ? "arrowLeft" : "arrowRight"}
                size={17}
                color={C.priText}
                strokeWidth={2}
              />
            </View>
          </T>
          <M
            t={`${dbt.debtor ? t("لي عند الزبون") : t("عليّ للزبون")}${dbt.desc ? " · " + dbt.desc : ""}`}
          />
          <Row>
            <View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
                maxFontSizeMultiplier={1.2}
                style={{
                  fontSize: 28,
                  fontWeight: "700",
                  color: col(sg(dbt)),
                  marginVertical: 8,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(sg(dbt))}
              </Text>
              {parallelAllEnabled(liveStats) && (
                <ParallelAmount text={parallelMoney(sg(dbt))} size={13} />
              )}
            </View>
            {dbt.writeOff ? (
              <M
                t={t("معدوم · {reason}", { reason: dbt.writeOff.reason || "" })}
              />
            ) : (
              dbt.settled && <M t={t("✔ مسدّد")} />
            )}
          </Row>
          <M
            t={t("الدين: {di}  ·  الاستحقاق: {due}", {
              di: dateLabel(dbt.di),
              due: dateLabel(dbt.due),
            })}
          />
        </View>
        <FlatList
          style={{ flex: 1 }}
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
          data={debtPays}
          keyExtractor={(p) => String(p.id)}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
          ListEmptyComponent={
            <M
              t={t("لا توجد عمليات بعد")}
              s={{ textAlign: "center", marginTop: 16 }}
            />
          }
          renderItem={({ item: p }) => {
            const v = (dbt.debtor ? 1 : -1) * p.a;
            return (
              <Card on={() => setM({ k: "tx", p })} s={{ padding: 12 }}>
                <Row>
                  <M t={txMeta(p)} s={{ flex: 1 }} />
                  <Text style={{ color: col(v), fontWeight: "700" }}>
                    {money(v)}
                  </Text>
                </Row>
              </Card>
            );
          }}
        />
        <View
          style={{
            padding: 12,
            borderTopWidth: 1,
            borderColor: C.divider,
            backgroundColor: C.card,
          }}
        >
          {!dbt.writeOff && (
            <ButtonRow>
              <ActionButton
                label={t("+ عملية")}
                variant="primary"
                onPress={() => addPayment(dbt)}
              />
              <ActionButton
                label={t("سداد الدين")}
                variant="success"
                onPress={() => settleDebt(dbt)}
              />
            </ButtonRow>
          )}
          {!dbt.settled && !dbt.writeOff && (
            <Btn
              t={t("إعدام الدين")}
              c={C.mut}
              on={() => writeOffDebt(dbt)}
              s={{ marginTop: 8 }}
            />
          )}
          <Btn
            t={t("حذف الدين")}
            c={R}
            on={() => delDebt(dbt)}
            s={{ marginTop: 8 }}
          />
        </View>
      </View>
    )
  );
};
