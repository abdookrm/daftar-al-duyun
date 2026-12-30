import { useEffect, useState } from "react";
import { AppState, View } from "react-native";
import { ActionButton } from "./ActionButton";
import { Card, M, Row } from "./components";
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
            fontSize: 13,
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
        s={{ marginVertical: 8 }}
      />
      <M
        t={t("حالة الصلاحية: {status}", {
          status: statusLabel(status, t),
        })}
      />
      <View style={{ marginTop: 12, gap: 8 }}>
        <ActionButton
          label={active ? t("تعطيل") : t("تفعيل")}
          variant={active ? "danger" : "success"}
          onPress={toggle}
          disabled={unavailable || !!busy}
          accessibilityLabel={active ? t("تعطيل") : t("تفعيل")}
        />
        {!unavailable && !granted && (
          <ActionButton
            label={
              status === "denied" ? t("فتح إعدادات النظام") : t("طلب الصلاحية")
            }
            variant="secondary"
            onPress={status === "denied" ? openNotificationSettings : request}
            disabled={!!busy}
          />
        )}
        {granted && enabled && (
          <ActionButton
            label={t("إرسال إشعار تجريبي")}
            variant="secondary"
            onPress={test}
            disabled={!!busy}
          />
        )}
        <ActionButton
          label={details ? t("إخفاء التفاصيل") : t("إظهار التفاصيل")}
          variant="secondary"
          onPress={() => onToggleDetails?.(!details)}
          disabled={!!busy}
        />
      </View>
      <M
        t={t(
          "افتراضيًا لا تُظهر الإشعارات أسماء الزبائن أو أوصاف الديون على شاشة القفل.",
        )}
        s={{ marginTop: 8, fontSize: 12 }}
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
