import Constants from "expo-constants";
import { installedIds } from "../extensions-core.js";
import { C } from "../ui/theme";
import { themeFamilyLabel } from "../ui/themes.js";
import { LANG_LABELS, normalizeLang } from "../i18n.js";
import { bidiIsolate, joinBidi } from "../ui/direction.js";

export const settingsSummaryFor = ({
  id,
  S,
  currency,
  lang,
  t,
  fontScale,
  lockConfig,
  notificationPermission = "loading",
  dropboxLinked = false,
}) => {
  const cloud = S?.settings?.cloud || {};
  if (id === "profile") {
    const account = cloud.telegramAccount;
    const name = [account?.firstName, account?.lastName]
      .filter(Boolean)
      .join(" ");
    return account
      ? name || account.username || t("تيليجرام مرتبط")
      : t("الملف الشخصي غير مرتبط");
  }
  if (id === "appearance") {
    const modeLabel =
      S?.settings?.theme === "auto"
        ? t("تلقائي")
        : C.isDark
          ? t("داكن")
          : t("فاتح");
    return joinBidi([
      currency,
      LANG_LABELS[normalizeLang(lang)],
      themeFamilyLabel(S?.settings?.themeStyle, lang),
      S?.settings?.themeMaterial === "glass" ||
      S?.settings?.themeStyle === "glass" ||
      S?.settings?.themeStyle === "transparent"
        ? t("زجاجي")
        : t("عادي"),
      modeLabel,
      `${Math.round(fontScale * 100)}%`,
    ]);
  }
  if (id === "statistics")
    return S?.settings?.liveStats?.enabled ? t("مفعّلة") : t("متوقفة");
  if (id === "security") return lockConfig ? t("مفعّل") : t("غير مفعّل");
  if (id === "notifications") {
    if (S?.settings?.notificationsEnabled === false) return t("معطّلة");
    if (notificationPermission === "granted") return t("مفعّلة");
    if (notificationPermission === "loading") return t("جارٍ الفحص…");
    if (notificationPermission === "unavailable")
      return t("غير متاحة على هذا الجهاز");
    if (notificationPermission === "denied")
      return t("صلاحية الإشعارات مرفوضة");
    return t("بانتظار الصلاحية");
  }
  if (id === "backup") {
    if (!dropboxLinked) return t("غير مرتبط");
    return lockConfig ? t("Dropbox") : t("القفل مطلوب");
  }
  if (id === "data")
    return t("{audit} حدث · {trash} عنصر", {
      audit: bidiIsolate((S?.audit || []).length),
      trash: bidiIsolate((S?.trash || []).length),
    });
  if (id === "extensions")
    return t("{n} مثبتة", { n: installedIds(S?.settings).length });
  if (id === "about")
    return t("الإصدار {version}", {
      version: String(Constants.expoConfig?.version || ""),
    });
  return "";
};
