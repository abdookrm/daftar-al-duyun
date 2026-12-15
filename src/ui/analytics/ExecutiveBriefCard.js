import { View } from "react-native";
import { Btn, M, Row } from "../components";
import { C, Text } from "../theme";
import { Section, pctText } from "../stats/primitives.js";

export const ExecutiveBriefCard = ({
  brief,
  side,
  money,
  t,
  onOpenStagnant,
}) => {
  if (!brief) return null;
  const lines = [];
  if (side === "to") {
    const direction =
      brief.change > 0.005
        ? t("ارتفعت")
        : brief.change < -0.005
          ? t("انخفضت")
          : t("استقرت");
    lines.push(
      t("ديون الزبائن {direction} بمقدار {value} خلال الفترة.", {
        direction,
        value: money(Math.abs(brief.change)),
      }),
    );
    lines.push(
      brief.collectionDays == null
        ? t("لا توجد دفعات كافية لحساب سرعة دوران التحصيل.")
        : t("سرعة دوران التحصيل: {days} يوماً لتصفير الرصيد النشط.", {
            days: brief.collectionDays,
          }),
    );
    lines.push(
      brief.stagnantCount
        ? t(
            "حسابات راكدة: {n} حساب بإجمالي {amount} دون حركة منذ أكثر من 30 يوماً.",
            {
              n: brief.stagnantCount,
              amount: money(brief.stagnantAmount),
            },
          )
        : t("لا توجد حسابات راكدة منذ أكثر من 30 يوماً."),
    );
  } else {
    lines.push(
      t("سدّدت {paid} مقابل التزامات جديدة {new} خلال الفترة.", {
        paid: money(brief.paid),
        new: money(brief.newObligations),
      }),
    );
    lines.push(
      t("تركّز المطالبات: أكبر {n} حسابات تمثل {pct} من الرصيد النشط.", {
        n: brief.top3Count,
        pct: pctText(brief.top3Share),
      }),
    );
    lines.push(
      brief.excessCount
        ? t("أرصدة مدفوعة مقدماً لصالحك: {n} حساب بإجمالي {amount}.", {
            n: brief.excessCount,
            amount: money(brief.excessAmount),
          })
        : t("لا توجد أرصدة مدفوعة مقدماً لصالحك."),
    );
  }
  return (
    <Section
      title={t("الملخص التنفيذي")}
      subtitle={t("قراءة سريعة لحركة السجل المختار ونقاط تحتاج متابعة.")}
      t={t}
    >
      {lines.map((line, index) => (
        <Row
          key={`brief-${index}`}
          s={{ alignItems: "flex-start", marginTop: index ? 8 : 0 }}
        >
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              backgroundColor: index === 2 ? C.warning : C.priSoft,
              alignItems: "center",
              justifyContent: "center",
              marginHorizontal: 2,
            }}
          >
            <Text
              style={{
                color: index === 2 ? C.onPri : C.pri,
                fontSize: 10,
                fontWeight: "800",
              }}
            >
              {index + 1}
            </Text>
          </View>
          <M
            t={line}
            s={{ flex: 1, fontSize: 11, lineHeight: 18, marginHorizontal: 6 }}
          />
        </Row>
      ))}
      {side === "to" && brief.stagnantCount > 0 && !!onOpenStagnant && (
        <Btn
          t={t("عرض الحسابات الراكدة ({n})", { n: brief.stagnantCount })}
          c={C.warning}
          on={onOpenStagnant}
          s={{ marginTop: 10, paddingVertical: 8 }}
        />
      )}
    </Section>
  );
};
