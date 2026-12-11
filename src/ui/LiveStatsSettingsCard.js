import React from "react";
import { Btn, Card, M, Row } from "./components";
import { C, Text } from "./theme";

export const LiveStatsSettingsCard = ({ enabled, onToggle, t }) => (
  <Card>
    <Row>
      <Text style={{ fontWeight: "800", color: C.tx }}>
        {t("الإحصائيات الحية")}
      </Text>
      <Text
        style={{
          color: enabled ? C.success : C.mut,
          fontWeight: "800",
          fontSize: 12,
        }}
      >
        {enabled ? t("مفعّلة") : t("متوقفة")}
      </Text>
    </Row>
    <M
      t={t(
        "تعرض بطاقات الزبائن أشرطة نسب مئوية، وتعرض الحسابات الفرعية نسبة كل حساب من إجمالي الزبون. تظهر أيضًا قيمة السوق الموازي تحت المبلغ عند توفر سعر P2P.",
      )}
      s={{ marginVertical: 6 }}
    />
    <Btn
      t={enabled ? t("إيقاف الإحصائيات الحية") : t("تشغيل الإحصائيات الحية")}
      c={enabled ? C.mut : C.pri}
      on={() => onToggle(!enabled)}
    />
    <M
      t={t(
        "هذه المؤشرات تُحسب من بيانات الديون الحالية ولا تُضاف إلى قاعدة البيانات. زر «مباشر» العائم في شاشة الديون يتحكم بها أيضًا.",
      )}
      s={{ fontSize: 10, marginTop: 6 }}
    />
  </Card>
);
