import { useState } from "react";
import { AUDIT_LIMIT, TRASH_LIMIT } from "../trash-core";
import { Btn, Card, Dropdown, In, M, Row, Sheet } from "../ui/components";
import { C, G, R, Text } from "../ui/theme";
import { BackupSettings } from "../ui/BackupSettings";
import { CurrencyCard } from "../ui/CurrencyCard";
import { ExtensionsCard } from "../ui/ExtensionsCard";
import { LiveStatsSettingsCard } from "../ui/LiveStatsSettingsCard";
import { NotificationsCard } from "../ui/NotificationsCard";
import { ProfileSettings } from "../ui/ProfileSettings";
import { ExperimentalFeatureNotice } from "../ui/ExperimentalFeatureNotice";
import { SecurityCard } from "../ui/SecurityCard";
import { StorageCard } from "../ui/StorageCard";
import { ThemePicker } from "../ui/ThemePicker";
import { GLASS_DEGREES } from "../ui/themes.js";
import { Switch, View } from "react-native";
import { inspectState } from "../state";
import { isExperimentalMacFeatureDisabled } from "../experimental";
import { LANG_LABELS, SUPPORTED_LANGS } from "../i18n.js";
import { showAlert } from "../ui/dialogs";

export const SettingsContent = ({ ctx }) => {
  const {
    S,
    activeThemeGlass,
    activeThemeMaterial,
    activeThemeMode,
    activeThemeStyle,
    adjustDensity,
    auditActionLabel,
    auditNameDraft,
    auditStamp,
    backups,
    catalogForUi,
    clearAudit,
    currency,
    densityScale,
    emptyTrash,
    extBusy,
    extData,
    extError,
    importDatabase,
    integrityIssueText,
    lang,
    liveStats,
    lockConfig,
    notificationsEnabled,
    notificationDetails,
    onNotificationPermissionChange,
    onOpenDebts,
    onOpenExtensions,
    onOpenSummary,
    parallelRate,
    parallelStatus,
    ref,
    refreshBackups,
    refreshSelectedExtensions,
    restoreBackup,
    restoreDropboxBackup,
    restoreFromTrash,
    restoreLanSync,
    requestLockPin,
    requestLockSecret,
    requestBackupSecret,
    getBackupPin,
    rememberBackupPin,
    backupPinSettings,
    hasAppLock,
    setBackupPinRemember,
    useLockPinForBackup,
    changeBackupPin,
    forgetSavedBackupPin,
    saveAuditName,
    saveCloud,
    secondaryCurrency,
    selectedExtensionIds,
    setAboutOpen,
    setAuditEnabled,
    setAuditNameDraft,
    setCurrency,
    setFontScale,
    setHideAmounts,
    setLanguage,
    setLiveStatsEnabled,
    setNotificationsEnabled,
    setNotificationDetails,
    setParallelScope,
    setSecondaryCurrency,
    setTheme,
    setThemeStyle,
    setThemeMaterial,
    setThemeGlass,
    setTiles,
    settingsSectionInfo,
    dropboxSyncNow,
    createDropboxBackup,
    deleteDropboxBackup,
    listDropboxBackups,
    syncStatus,
    t,
    tileMode,
    toggleExtension,
    updateExtensionConfig,
    updateLockConfig,
    webImport,
  } = ctx;
  const [integrityReport, setIntegrityReport] = useState(null);
  const [auditOpen, setAuditOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);

  const SettingsSubheading = ({ children }) => (
    <Text
      style={{
        fontWeight: "700",
        color: C.tx,
        fontSize: 13,
        marginTop: 16,
        marginBottom: 8,
      }}
    >
      {children}
    </Text>
  );

  const renderProfileSettings = () => (
    <ProfileSettings state={S} onSaveCloud={saveCloud} t={t} lang={lang} />
  );

  const renderAppearanceSettings = () => (
    <>
      <CurrencyCard
        currency={currency}
        secondaryCurrency={secondaryCurrency}
        lang={lang}
        t={t}
        setCurrency={setCurrency}
        setSecondaryCurrency={setSecondaryCurrency}
        parallelRate={parallelRate}
        parallelStatus={parallelStatus}
        onOpenExtensions={onOpenExtensions}
      />
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("اللغة / Language")}</Text>
        <M
          t={t(
            "يمكنك تغيير اللغة في أي وقت. الترجمات الجديدة آلية وقابلة للمراجعة.",
          )}
          s={{ marginVertical: 8 }}
        />
        <Dropdown
          label={LANG_LABELS[lang]}
          options={SUPPORTED_LANGS.map((code) => [code, LANG_LABELS[code]])}
          value={lang}
          onSelect={setLanguage}
          accessibilityLabel={t("اللغة / Language")}
          searchable
          searchPlaceholder={t("ابحث عن لغة…")}
          emptyLabel={t("لا توجد نتائج.")}
          showChevron
          s={{ width: "100%" }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("المظهر وحجم الخط")}</Text>
        <M
          t={t(
            "اختر الوضع وعائلة الألوان، وكبّر الخط إذا كنت تحتاج قراءة أوضح.",
          )}
          s={{ marginVertical: 8 }}
        />
        <Row s={{ gap: 8 }}>
          {[
            ["light", "فاتح"],
            ["dark", "داكن"],
            ["auto", "تلقائي"],
          ].map(([mode, label]) => (
            <Btn
              key={mode}
              t={t(label)}
              icon={
                mode === "light" ? "sun" : mode === "dark" ? "moon" : "auto"
              }
              iconSize={14}
              c={activeThemeMode === mode ? C.pri : C.mut}
              on={() => setTheme(mode)}
              s={{ flex: 1, minWidth: 0, paddingHorizontal: 8 }}
            />
          ))}
        </Row>
        <M
          t={t("القسم")}
          s={{ marginTop: 12, fontWeight: "700", color: C.tx }}
        />
        <Row s={{ gap: 8, marginTop: 8 }}>
          {[
            ["solid", "عادي", "layers"],
            ["glass", "زجاجي", "sparkles"],
          ].map(([material, label, icon]) => (
            <Btn
              key={material}
              t={t(label)}
              icon={icon}
              iconSize={14}
              c={activeThemeMaterial === material ? C.pri : C.mut}
              on={() => setThemeMaterial(material)}
              s={{ flex: 1, minWidth: 0, paddingHorizontal: 8 }}
            />
          ))}
        </Row>
        {activeThemeMaterial === "glass" ? (
          <>
            <M
              t={t("درجة الزجاج")}
              s={{ marginTop: 12, fontWeight: "700", color: C.tx }}
            />
            <M
              t={t(
                "الدرجة الأعلى أكثر شفافية وضبابًا. النصوص تبقى مقروءة في كل درجة.",
              )}
              s={{ marginTop: 2, marginBottom: 6 }}
            />
            <Row s={{ gap: 8 }}>
              {GLASS_DEGREES.map((degree) => (
                <Btn
                  key={degree}
                  t={String(degree)}
                  c={activeThemeGlass === degree ? C.pri : C.mut}
                  on={() => setThemeGlass(degree)}
                  s={{ flex: 1, minWidth: 0, paddingHorizontal: 0 }}
                />
              ))}
            </Row>
          </>
        ) : null}
        <M
          t={t("عائلة المظهر")}
          s={{ marginTop: 12, fontWeight: "700", color: C.tx }}
        />
        <ThemePicker
          value={activeThemeStyle}
          mode={C.mode}
          lang={lang}
          onChange={setThemeStyle}
        />
        <M
          t={t("حجم الخط")}
          s={{ marginTop: 12, fontWeight: "700", color: C.tx }}
        />
        <Row s={{ gap: 8 }}>
          {[0.9, 1, 1.15, 1.3].map((value) => (
            <Btn
              key={value}
              t={`${Math.round(value * 100)}%`}
              c={
                Math.abs((Number(S.settings?.fontScale) || 1) - value) < 0.01
                  ? C.pri
                  : C.mut
              }
              on={() => setFontScale(value)}
              s={{ flex: 1, minWidth: 0, paddingHorizontal: 8 }}
            />
          ))}
        </Row>
        <Btn
          t={S.settings?.hideAmounts ? t("إظهار المبالغ") : t("إخفاء المبالغ")}
          c={S.settings?.hideAmounts ? C.pri : C.mut}
          on={() => setHideAmounts(!S.settings?.hideAmounts)}
          s={{ marginTop: 12 }}
        />
        <M
          t={t(
            "إخفاء المبالغ يخفي الأرقام في الشاشات فقط، ولا يغيّر البيانات المحفوظة.",
          )}
          s={{ marginTop: 4, fontSize: 12 }}
        />
        <M
          t={t("معاينة: هذا النص يتبع حجم الخط المختار.")}
          s={{
            marginTop: 8,
            fontSize: 13,
            color: C.tx,
            backgroundColor: C.soft,
            padding: 12,
            borderRadius: C.radiusSm,
          }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("كثافة العرض والبلاطات")}</Text>
        <M
          t={t(
            "اضبط حجم صفوف قائمة الديون، واعرضها كبلاطات على الشاشات الكبيرة.",
          )}
          s={{ marginVertical: 8 }}
        />
        <Row s={{ gap: 8, alignItems: "center" }}>
          <Btn
            t="−"
            c={C.mut}
            on={() => adjustDensity(-0.05)}
            disabled={densityScale <= 0.5}
            s={{ minWidth: 44, paddingHorizontal: 8 }}
          />
          <Text
            style={{
              minWidth: 58,
              textAlign: "center",
              fontWeight: "800",
              color: C.tx,
            }}
          >
            {Math.round(densityScale * 100)}%
          </Text>
          <Btn
            t="+"
            c={C.mut}
            on={() => adjustDensity(0.05)}
            disabled={densityScale >= 1.5}
            s={{ minWidth: 44, paddingHorizontal: 8 }}
          />
        </Row>
        <Btn
          t={tileMode ? t("إخفاء البلاطات") : t("عرض كبلاطات")}
          c={tileMode ? C.pri : C.mut}
          on={() => setTiles(!tileMode)}
          s={{ marginTop: 8 }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("الأدوات والتحليلات")}</Text>
        <M
          t={t(
            "افتح زر الأدوات العائم في الشاشة الرئيسية للتنقل بين الملخص والإحصائيات والإضافات في نافذة واحدة.",
          )}
          s={{ marginVertical: 8 }}
        />
        <Btn
          t={t("فتح الأدوات")}
          c={C.mut}
          on={onOpenSummary}
          s={{ marginTop: 4 }}
        />
      </Card>
    </>
  );

  const renderStatisticsSettings = () => (
    <LiveStatsSettingsCard
      enabled={liveStats?.enabled === true}
      onToggle={setLiveStatsEnabled}
      parallelScope={liveStats?.parallelScope || "off"}
      onParallelScope={setParallelScope}
      parallelRate={parallelRate}
      parallelStatus={parallelStatus}
      t={t}
    />
  );

  const renderSecuritySettings = () => (
    <SecurityCard config={lockConfig} onChange={updateLockConfig} t={t} />
  );

  const renderNotificationsSettings = () =>
    isExperimentalMacFeatureDisabled("notifications") ? (
      <ExperimentalFeatureNotice
        t={t}
        title="الإشعارات معطّلة في النسخة التجريبية"
        message="تم تعطيل تذكيرات الاستحقاق مؤقتًا في نسخة macOS التجريبية. تبقى بقية بيانات الديون والتنبيهات داخل التطبيق متاحة."
      />
    ) : (
      <NotificationsCard
        t={t}
        enabled={notificationsEnabled}
        details={notificationDetails}
        onToggle={setNotificationsEnabled}
        onToggleDetails={setNotificationDetails}
        onPermissionChange={onNotificationPermissionChange}
      />
    );

  const renderBackupSettings = () => (
    <BackupSettings
      state={S}
      backups={backups}
      lockConfig={lockConfig}
      lang={lang}
      t={t}
      webImport={webImport}
      onRefreshBackups={refreshBackups}
      onRestoreBackup={restoreBackup}
      onRestoreDropboxBackup={restoreDropboxBackup}
      onRestoreLanSync={restoreLanSync}
      requestLockPin={requestLockPin}
      requestLockSecret={requestLockSecret}
      requestBackupSecret={requestBackupSecret}
      getBackupPin={getBackupPin}
      rememberBackupPin={rememberBackupPin}
      backupPinSettings={backupPinSettings}
      hasAppLock={hasAppLock}
      setBackupPinRemember={setBackupPinRemember}
      useLockPinForBackup={useLockPinForBackup}
      changeBackupPin={changeBackupPin}
      forgetSavedBackupPin={forgetSavedBackupPin}
      onSaveCloud={saveCloud}
      onSyncDropboxNow={dropboxSyncNow}
      onCreateDropboxBackup={createDropboxBackup}
      onDeleteDropboxBackup={deleteDropboxBackup}
      onListDropboxBackups={listDropboxBackups}
      dropboxSyncStatus={syncStatus}
      onImportDatabase={importDatabase}
    />
  );

  const renderDataSettings = () => (
    <>
      <SettingsSubheading>{t("حجم البيانات على الجهاز")}</SettingsSubheading>
      <StorageCard t={t} />
      <SettingsSubheading>{t("سلامة البيانات")}</SettingsSubheading>
      <Card>
        <M
          t={t(
            "افحص البيانات دون تعديلها لاكتشاف المراجع المفقودة أو التواريخ غير الصالحة.",
          )}
          s={{ marginVertical: 8 }}
        />
        <Btn
          t={t("فحص سلامة البيانات")}
          c={C.mut}
          on={() => {
            const issues = inspectState(ref.current);
            if (!issues.length) {
              showAlert(
                t("فحص سلامة البيانات"),
                t("لا توجد مشاكل في سلامة البيانات."),
              );
              return;
            }
            setIntegrityReport(issues);
          }}
        />
      </Card>
      <SettingsSubheading>{t("سجل التدقيق")}</SettingsSubheading>
      <Card>
        <M
          t={t("يسجل من عدّل أو حذف ومتى. يمكنك تعطيله أو مسحه في أي وقت.")}
          s={{ marginVertical: 8 }}
        />
        <M
          t={t("يُحتفظ بآخر {n} حدث. لا يسجل التوكنات أو أسرار الاتصال.", {
            n: AUDIT_LIMIT,
          })}
          s={{ marginBottom: 8, fontSize: 12 }}
        />
        <Row s={{ alignItems: "center", marginVertical: 4 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700" }}>{t("تسجيل التدقيق")}</Text>
            <M t={S.settings?.auditEnabled === false ? t("معطّل") : t("مفعّل")} />
          </View>
          <Switch
            value={S.settings?.auditEnabled !== false}
            onValueChange={setAuditEnabled}
            accessibilityLabel={t("تسجيل التدقيق")}
          />
        </Row>
        <Btn
          t={t("مسح السجل")}
          c={C.mut}
          on={clearAudit}
          s={{ marginTop: 8 }}
        />
        <M
          t={t("المسح يحذف الأحداث المحفوظة فقط، ولا يمس الزبائن أو الديون.")}
          s={{ marginTop: 4, fontSize: 12 }}
        />
        <M t={t("اسم المستخدم في السجل")} s={{ marginTop: 12 }} />
        <In
          value={auditNameDraft}
          onChangeText={setAuditNameDraft}
          placeholder={t("المستخدم")}
          autoCapitalize="words"
        />
        <Btn
          t={t("حفظ الاسم")}
          c={C.mut}
          on={saveAuditName}
          s={{ marginTop: 4 }}
        />
        <Btn
          t={t("عرض السجل ({n})", { n: (S.audit || []).length })}
          c={C.pri}
          on={() => setAuditOpen(true)}
          s={{ marginTop: 8 }}
        />
      </Card>
      <SettingsSubheading>{t("سلة المحذوفات")}</SettingsSubheading>
      <Card>
        <M
          t={t("لا يُحذف العنصر نهائيًا مباشرة؛ يبقى هنا ويمكن استعادته.")}
          s={{ marginVertical: 8 }}
        />
        <M
          t={t("تُحفظ آخر {n} عنصرًا محذوفًا.", { n: TRASH_LIMIT })}
          s={{ marginBottom: 8, fontSize: 12 }}
        />
        <Btn
          t={t("عرض السلة ({n})", { n: (S.trash || []).length })}
          c={C.pri}
          on={() => setTrashOpen(true)}
        />
      </Card>
      <SettingsSubheading>{t("التقارير وكشوف الحساب")}</SettingsSubheading>
      <Card>
        <M
          t={t(
            "تصدير تقرير CSV أو PDF من الملخص، وفتح كشف حساب زبون من قائمة الديون.",
          )}
          s={{ marginBottom: 8 }}
        />
        <Row s={{ flexWrap: "wrap", gap: 8 }}>
          <Btn t={t("فتح الملخص")} c={C.pri} on={onOpenSummary} />
          <Btn t={t("فتح الديون")} c={C.mut} on={onOpenDebts} />
        </Row>
      </Card>
    </>
  );

  const renderExtensionsSettings = () => (
    <ExtensionsCard
      catalog={catalogForUi}
      installed={selectedExtensionIds}
      data={extData}
      busyId={extBusy}
      error={extError}
      onToggle={toggleExtension}
      onRefreshAll={refreshSelectedExtensions}
      onConfigChange={updateExtensionConfig}
      settings={S.settings}
      t={t}
      lang={lang}
    />
  );

  const renderAboutSettings = () => (
    <Card>
      <Text style={{ fontWeight: "700" }}>{t("حول التطبيق")}</Text>
      <M
        t={t("معلومات الإصدار الحالي والإصدارات السابقة")}
        s={{ marginVertical: 8 }}
      />
      <Btn
        t={t("عرض معلومات الإصدار")}
        c={C.mut}
        on={() => setAboutOpen(true)}
      />
    </Card>
  );

  const settingsBody = !settingsSectionInfo
    ? null
    : settingsSectionInfo.id === "profile"
      ? renderProfileSettings()
      : settingsSectionInfo.id === "appearance"
        ? renderAppearanceSettings()
        : settingsSectionInfo.id === "statistics"
          ? renderStatisticsSettings()
          : settingsSectionInfo.id === "security"
            ? renderSecuritySettings()
            : settingsSectionInfo.id === "notifications"
              ? renderNotificationsSettings()
              : settingsSectionInfo.id === "backup"
                ? renderBackupSettings()
                : settingsSectionInfo.id === "data"
                  ? renderDataSettings()
                  : settingsSectionInfo.id === "extensions"
                    ? renderExtensionsSettings()
                    : settingsSectionInfo.id === "about"
                      ? renderAboutSettings()
                      : null;
  return (
    <>
      {settingsBody}
      {auditOpen && (
        <Sheet
          title={t("سجل التدقيق")}
          onClose={() => setAuditOpen(false)}
          maxWidth={640}
        >
          {(S.audit || []).length ? (
            [...S.audit].reverse().map((entry) => (
              <View
                key={entry.id}
                style={{
                  paddingVertical: 8,
                  borderBottomWidth: 1,
                  borderColor: C.divider,
                }}
              >
                <Row s={{ alignItems: "flex-start", gap: 8 }}>
                  <Text style={{ color: C.tx, fontWeight: "700", flex: 1 }}>
                    {entry.details || entry.action}
                  </Text>
                  <M t={auditStamp(entry.at)} s={{ fontSize: 12 }} />
                </Row>
                <M
                  t={t("{actor} · {action}", {
                    actor: entry.actor || t("المستخدم"),
                    action: auditActionLabel(entry.action || "update"),
                  })}
                  s={{ fontSize: 12, marginTop: 4 }}
                />
              </View>
            ))
          ) : (
            <M t={t("لا توجد أحداث مسجلة بعد.")} />
          )}
        </Sheet>
      )}
      {trashOpen && (
        <Sheet
          title={t("سلة المحذوفات")}
          onClose={() => setTrashOpen(false)}
          maxWidth={640}
        >
          {(S.trash || []).length ? (
            <>
              {S.trash.map((entry) => (
                <Row
                  key={entry.id}
                  s={{
                    paddingVertical: 8,
                    borderBottomWidth: 1,
                    borderColor: C.divider,
                    gap: 8,
                    alignItems: "flex-start",
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{ color: C.tx, fontWeight: "700" }}
                    >
                      {entry.label || t("عنصر محذوف")}
                    </Text>
                    <M
                      t={t("{kind} · {at}", {
                        kind:
                          entry.kind === "contact"
                            ? t("زبون")
                            : entry.kind === "payment"
                              ? t("دفعة")
                              : t("دين"),
                        at: auditStamp(entry.at),
                      })}
                      s={{ fontSize: 12 }}
                    />
                  </View>
                  <Btn
                    t={t("استعادة")}
                    c={G}
                    on={() => restoreFromTrash(entry)}
                    s={{ minWidth: 80, paddingHorizontal: 8 }}
                  />
                </Row>
              ))}
              <Btn
                t={t("إفراغ السلة")}
                c={R}
                on={emptyTrash}
                s={{ marginTop: 12 }}
              />
            </>
          ) : (
            <M t={t("السلة فارغة.")} />
          )}
        </Sheet>
      )}
      {!!integrityReport && (
        <Sheet
          title={t("فحص سلامة البيانات")}
          onClose={() => setIntegrityReport(null)}
          maxWidth={640}
        >
          {integrityReport.map((issue) => (
            <View
              key={issue.type}
              style={{
                borderWidth: 1,
                borderColor: C.divider,
                borderRadius: 12,
                backgroundColor: C.soft,
                padding: 12,
              }}
            >
              <Text
                selectable
                style={{ color: C.tx, fontSize: 13, lineHeight: 20 }}
              >
                {integrityIssueText(issue, currency)}
              </Text>
            </View>
          ))}
        </Sheet>
      )}
    </>
  );
};
