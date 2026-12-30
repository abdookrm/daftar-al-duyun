import { restoreTrashEntry } from "./trash-core";
import { themeFamilyLabel } from "./ui/themes";
import { normalizeGlassDegree } from "./ui/themes/glass.js";
import { localeOf, nextLang, normalizeLang } from "./i18n.js";
import {
  defaultSecondaryCurrency,
  normalizeCurrencyCode,
} from "./currencies.js";

export function createSettingsActions({
  commit,
  t,
  lang,
  auditNameDraft,
  showAlert,
}) {
  const setLanguage = (next) =>
    commit((x) => {
      x.settings = {
        ...(x.settings || {}),
        lang: normalizeLang(next),
      };
    });
  const toggleLanguage = () =>
    commit((x) => {
      x.settings = {
        ...(x.settings || {}),
        lang: nextLang(x.settings?.lang),
      };
    });
  const setCurrency = (code) =>
    commit((x) => {
      const currency = normalizeCurrencyCode(code);
      const liveStats = x.settings?.liveStats || {};
      const secondary = normalizeCurrencyCode(liveStats.secondaryCurrency, "");
      x.settings = {
        ...(x.settings || {}),
        currency,
        liveStats: {
          ...liveStats,
          ...(secondary && secondary !== currency
            ? {}
            : { secondaryCurrency: defaultSecondaryCurrency(currency) }),
        },
      };
    });
  const setLiveStatsEnabled = (enabled) =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          liveStats: {
            ...(x.settings?.liveStats || {}),
            enabled: Boolean(enabled),
          },
        };
      },
      {
        action: "settings",
        details: enabled
          ? t("تفعيل الإحصائيات الحية")
          : t("تعطيل الإحصائيات الحية"),
      },
    );
  const setSecondaryCurrency = (code) =>
    commit((x) => {
      const currency = normalizeCurrencyCode(code, "");
      if (!currency || currency === normalizeCurrencyCode(x.settings?.currency))
        return;
      x.settings = {
        ...(x.settings || {}),
        liveStats: {
          ...(x.settings?.liveStats || {}),
          secondaryCurrency: currency,
        },
      };
    });
  const setParallelScope = (scope) =>
    commit(
      (x) => {
        const next = ["off", "home", "all"].includes(scope) ? scope : "off";
        x.settings = {
          ...(x.settings || {}),
          liveStats: {
            ...(x.settings?.liveStats || {}),
            parallelScope: next,
            showParallelTotals: next !== "off",
          },
        };
      },
      {
        action: "settings",
        details:
          scope === "all"
            ? t("عرض السوق الموازي على كل المبالغ")
            : scope === "home"
              ? t("عرض السوق الموازي في الشاشة الرئيسية")
              : t("إخفاء السوق الموازي"),
      },
    );
  const setShowParallelTotals = (enabled) =>
    setParallelScope(enabled ? "all" : "off");
  const setLiquidity = (value) =>
    commit((x) => {
      x.settings = {
        ...(x.settings || {}),
        liquidity: Math.max(0, Number(value) || 0),
      };
    });
  const setTheme = (theme) =>
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), theme };
      },
      {
        action: "settings",
        details:
          theme === "dark"
            ? t("الوضع الداكن")
            : theme === "auto"
              ? t("تلقائي")
              : t("الوضع الفاتح"),
      },
    );
  const setThemeStyle = (themeStyle) =>
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), themeStyle };
      },
      {
        action: "settings",
        details: themeFamilyLabel(themeStyle, lang),
      },
    );
  const setThemeMaterial = (themeMaterial) =>
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), themeMaterial };
      },
      {
        action: "settings",
        details: themeMaterial === "glass" ? t("زجاجي") : t("عادي"),
      },
    );
  const setThemeGlass = (value) =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          themeGlass: normalizeGlassDegree(value),
        };
      },
      { action: "settings", details: t("درجة الزجاج") },
    );
  const setFontScale = (fontScale) =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          fontScale: Math.max(0.85, Math.min(1.5, Number(fontScale) || 1)),
        };
      },
      { action: "settings", details: t("حجم الخط") },
    );
  const setHideAmounts = (enabled) =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          hideAmounts: Boolean(enabled),
        };
      },
      {
        action: "settings",
        details: enabled ? t("إخفاء المبالغ") : t("إظهار المبالغ"),
      },
    );
  const saveCloud = (cloud) =>
    commit((x) => {
      x.settings = { ...(x.settings || {}), cloud };
    });
  const setNotificationsEnabled = (enabled) =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          notificationsEnabled: Boolean(enabled),
        };
      },
      {
        action: "settings",
        details: enabled ? t("تفعيل الإشعارات") : t("تعطيل الإشعارات"),
      },
    );
  const setNotificationDetails = (enabled) =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          notificationDetails: Boolean(enabled),
        };
      },
      {
        action: "settings",
        details: enabled
          ? t("إظهار تفاصيل الإشعارات")
          : t("إخفاء تفاصيل الإشعارات"),
      },
    );
  const setAuditEnabled = (enabled) =>
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), auditEnabled: enabled };
      },
      {
        action: "settings",
        details: enabled ? t("تفعيل سجل التدقيق") : t("تعطيل سجل التدقيق"),
      },
    );
  const saveAuditName = () =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          auditName: String(auditNameDraft || "").trim(),
        };
      },
      { action: "settings", details: t("اسم المستخدم في سجل التدقيق") },
    );
  const clearAudit = () =>
    showAlert(t("مسح سجل التدقيق"), t("هل تريد مسح كل سجل التدقيق؟"), [
      { text: t("إلغاء"), style: "cancel" },
      {
        text: t("مسح"),
        style: "destructive",
        onPress: () =>
          commit(
            (x) => {
              x.audit = [];
            },
            { audit: false },
          ),
      },
    ]);
  const restoreFromTrash = (entry) => {
    let result = null;
    commit(
      (x) => {
        result = restoreTrashEntry(x, entry.id);
      },
      {
        action: "restore",
        details: t("استعادة {label}", { label: entry.label }),
      },
    );
    showAlert(
      t("استعادة من سلة المحذوفات"),
      result?.restored
        ? t("تمت استعادة {n} عنصر.", { n: result.restored })
        : t("تعذّرت الاستعادة لأن العنصر المرتبط لم يعد موجودًا."),
    );
  };
  const emptyTrash = () =>
    showAlert(
      t("إفراغ سلة المحذوفات"),
      t("سيتم حذف كل العناصر الموجودة في السلة نهائيًا. هل تريد المتابعة؟"),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("إفراغ"),
          style: "destructive",
          onPress: () =>
            commit(
              (x) => {
                x.trash = [];
              },
              { action: "delete", details: t("إفراغ سلة المحذوفات") },
            ),
        },
      ],
    );
  const auditActionLabel = (action) => {
    const labels = {
      delete: t("حذف"),
      restore: t("استعادة"),
      settings: t("إعدادات"),
      update: t("تعديل"),
    };
    return labels[action] || String(action || "");
  };
  const auditStamp = (at) => {
    const date = new Date(at);
    if (Number.isNaN(date.getTime())) return String(at || "");
    return date.toLocaleString(localeOf(lang), {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return {
    setLanguage,
    toggleLanguage,
    setCurrency,
    setLiveStatsEnabled,
    setSecondaryCurrency,
    setParallelScope,
    setShowParallelTotals,
    setLiquidity,
    setTheme,
    setThemeStyle,
    setThemeMaterial,
    setThemeGlass,
    setFontScale,
    setHideAmounts,
    saveCloud,
    setNotificationsEnabled,
    setNotificationDetails,
    setAuditEnabled,
    saveAuditName,
    clearAudit,
    restoreFromTrash,
    emptyTrash,
    auditActionLabel,
    auditStamp,
  };
}
