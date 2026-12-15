import { useEffect, useState } from "react";
import { TextInput, TouchableOpacity as T, View } from "react-native";
import { M, Panel, Row } from "../components";
import { C, G, Text } from "../theme";
import { Money, pctText } from "../stats/primitives.js";
import { buildCoverage } from "../../analytics/insights.js";

export const LiquidityCard = ({
  combined,
  liquidity,
  onChange,
  money,
  t,
  open,
  onToggle,
}) => {
  const [draft, setDraft] = useState(
    Number(liquidity) > 0 ? String(liquidity) : "",
  );
  useEffect(() => {
    setDraft(Number(liquidity) > 0 ? String(liquidity) : "");
  }, [liquidity]);
  const coverage = buildCoverage(combined, liquidity);
  const save = () => onChange?.(Math.max(0, Number(draft) || 0));
  return (
    <Panel s={{ padding: 10, marginBottom: 10 }}>
      <T
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={t("السيولة والتغطية")}
      >
        <Row>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: C.tx, fontWeight: "800", fontSize: 14 }}>
              {t("السيولة والتغطية (البنك / النقد)")}
            </Text>
            <M
              t={t("اختياري · تُحفظ محلياً لحساب التغطية")}
              s={{ fontSize: 10, marginTop: 2 }}
            />
          </View>
          <Text style={{ color: C.mut, fontWeight: "800", fontSize: 18 }}>
            {open ? "−" : "+"}
          </Text>
        </Row>
      </T>
      {open && (
        <View style={{ marginTop: 10 }}>
          <Row>
            <M t={t("إجمالي الرصيد البنكي والنقدي")} s={{ fontSize: 11 }} />
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onEndEditing={save}
              onSubmitEditing={save}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={C.mut}
              style={{
                flex: 1,
                minWidth: 0,
                marginHorizontal: 8,
                paddingVertical: 6,
                paddingHorizontal: 9,
                borderRadius: C.radiusSm,
                borderWidth: 1,
                borderColor: C.bd,
                backgroundColor: C.soft,
                color: C.tx,
                textAlign: "center",
                fontVariant: ["tabular-nums"],
              }}
            />
          </Row>
          {coverage.hasLiquidity ? (
            <>
              <M
                t={
                  coverage.coverage == null
                    ? t("لا توجد مطالبات عليّ حالياً.")
                    : t("سيولتك تغطي {pct}% من مطالبات عليّ", {
                        pct: pctText(coverage.coverage),
                      })
                }
                s={{
                  marginTop: 8,
                  fontSize: 12,
                  fontWeight: "700",
                  color: coverage.covered ? G : C.warning,
                }}
              />
              <Row s={{ marginTop: 5 }}>
                <M t={t("المركز الشامل")} s={{ fontSize: 11 }} />
                <Money
                  value={coverage.comprehensive}
                  color={C.tx}
                  money={money}
                  style={{ fontSize: 14 }}
                />
              </Row>
              <M
                t={t("السيولة + المتبقي لي − المتبقي عليّ")}
                s={{ fontSize: 9, marginTop: 2 }}
              />
            </>
          ) : (
            <M
              t={t("أدخل رصيدك البنكي والنقدي لحساب نسبة التغطية.")}
              s={{ marginTop: 8, fontSize: 11 }}
            />
          )}
        </View>
      )}
    </Panel>
  );
};
