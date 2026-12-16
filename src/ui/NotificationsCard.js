import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { Btn, Card, M, Row } from "./components";
import { C, G, R, Text } from "./theme";
import { showAlert } from "./dialogs";
import {
  notificationPermissionStatus,
  openNotificationSettings,
  requestNotificationPermission,
  sendTestNotification,
} from "../notifications";

const statusLabel = (status, t) => {
  if (status === "granted") return t("ممنوحة");
  if (status === "denied") return t("مرفوضة");
  if (status === "undetermined") return t("غير محددة");
  if (status === "unavailable") return t("غير متاحة على هذا الجهاز");
  return t("جارٍ الفحص…");
};

export const NotificationsCard = ({
  t,
  enabled,
  details,
  onToggle,
  onToggleDetails,
  onPermissionChange,
}) => {
  const [status, setStatus] = useState("loading");
  const [busy, setBusy] = useState("");

  const refresh = () =>
    notificationPermissionStatus()
      .then(setStatus)
      .catch(() => setStatus("unavailable"));

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => subscription.remove();
  }, []);

  const unavailable = status === "unavailable";
  const granted = status === "granted";
  const active = enabled && granted;

  const toggle = async () => {
    if (active) {
      onToggle(false);
      return;
    }
    setBusy("toggle");
    try {
      const next = granted ? "granted" : await requestNotificationPermission();
      setStatus(next);
      if (next === "granted") onToggle(true);
      onPermissionChange?.(next);
      if (next === "denied") {
        showAlert(
          t("صلاحية الإشعارات مرفوضة"),
          t("افتح إعدادات النظام للسماح بالإشعارات."),
        );
      }
    } catch {
      setStatus("unavailable");
      onPermissionChange?.("unavailable");
    } finally {
      setBusy("");
    }
  };

  const request = async () => {
    setBusy("request");
    try {
      const next = await requestNotificationPermission();
      setStatus(next);
      if (next === "granted") onToggle(true);
      onPermissionChange?.(next);
      if (next === "denied")
        showAlert(
          t("صلاحية الإشعارات مرفوضة"),
          t("افتح إعدادات النظام للسماح بالإشعارات."),
        );
    } catch {
      setStatus("unavailable");
      onPermissionChange?.("unavailable");
    } finally {
      setBusy("");
    }
  };

  const test = async () => {
    setBusy("test");
    try {
      await sendTestNotification(t);
      showAlert(t("إشعار تجريبي"), t("تم إرسال إشعار تجريبي."));
    } catch (error) {
      showAlert(
        t("تعذّر إرسال الإشعار التجريبي"),
        String(error?.message || error || ""),
      );
    } finally {
      setBusy("");
    }
  };

  return (
    <Card>
      <Row>
        <ViewTitle t={t("تذكيرات الاستحقاق")} />
        <Text
          style={{
            color: active ? G : C.mut,
            fontWeight: "800",
            fontSize: 12,
          }}
        >
          {status === "loading"
            ? t("جارٍ الفحص…")
            : active
              ? t("مفعّلة")
              : enabled
                ? status === "denied"
                  ? t("صلاحية الإشعارات مرفوضة")
                  : t("بانتظار الصلاحية")
                : t("معطّلة")}
        </Text>
      </Row>
      <M
        t={t(
          "إشعارات محلية قبل 3 أيام وقبل يوم ويوم الاستحقاق. تعمل دون إنترنت.",
        )}
        s={{ marginVertical: 6 }}
      />
      <M
        t={t("حالة الصلاحية: {status}", {
          status: statusLabel(status, t),
        })}
      />
      <Row s={{ flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        <Btn
          t={active ? t("تعطيل") : t("تفعيل")}
          c={active ? R : G}
          on={toggle}
          disabled={unavailable || !!busy}
          s={{ minWidth: 100 }}
        />
        {!unavailable && !granted && (
          <Btn
            t={
              status === "denied" ? t("فتح إعدادات النظام") : t("طلب الصلاحية")
            }
            c={C.mut}
            on={status === "denied" ? openNotificationSettings : request}
            disabled={!!busy}
          />
        )}
        {granted && enabled && (
          <Btn
            t={t("إرسال إشعار تجريبي")}
            c={C.pri}
            on={test}
            disabled={!!busy}
          />
        )}
      </Row>
      <Row s={{ flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        <Btn
          t={details ? t("إخفاء التفاصيل") : t("إظهار التفاصيل")}
          c={details ? R : C.mut}
          on={() => onToggleDetails?.(!details)}
          disabled={!!busy}
        />
      </Row>
      <M
        t={t(
          "افتراضيًا لا تُظهر الإشعارات أسماء الزبائن أو أوصاف الديون على شاشة القفل.",
        )}
        s={{ marginTop: 6, fontSize: 10 }}
      />
      {unavailable && (
        <M t={t("الإشعارات غير متاحة على هذا الجهاز.")} s={{ marginTop: 8 }} />
      )}
    </Card>
  );
};

const ViewTitle = ({ t }) => (
  <Text style={{ flex: 1, fontWeight: "700", color: C.tx }}>{t}</Text>
);
