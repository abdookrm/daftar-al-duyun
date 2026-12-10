import React from "react";
import { AUDIT_LIMIT, TRASH_LIMIT } from "../trash-core";
import { Btn, Card, In, M, Row } from "../ui/components";
import { C, G, R, Text } from "../ui/theme";
import { CloudCard } from "../ui/CloudCard";
import { DropboxCard } from "../ui/DropboxCard";
import { ExtensionsCard } from "../ui/ExtensionsCard";
import { NotificationsCard } from "../ui/NotificationsCard";
import { SecurityCard } from "../ui/SecurityCard";
import { SyncCard } from "../ui/SyncCard";
import { ThemePicker } from "../ui/ThemePicker";
import { View } from "react-native";
import { dateLabel } from "../format";
import { exportDb } from "../dbfile";
import { inspectState } from "../state";
import { showAlert } from "../ui/dialogs";
import { translateError } from "../i18n";

export const SettingsContent = ({ ctx }) => {
  const { S, activeThemeMode, activeThemeStyle, adjustDensity, auditActionLabel, auditNameDraft, auditStamp, backups, catalogForUi, clearAudit, currency, densityScale, emptyTrash, extBusy, extData, extError, importDatabase, integrityIssueText, lang, lockConfig, notificationsEnabled, onNotificationPermissionChange, onOpenDebts, onOpenSummary, ref, refreshBackups, refreshSelectedExtensions, restoreBackup, restoreDropboxBackup, restoreFromTrash, restoreLanSync, restoreTelegramBackup, saveAuditName, saveCloud, selectedExtensionIds, setAboutOpen, setAuditEnabled, setAuditNameDraft, setCurrency, setFontScale, setNotificationsEnabled, setTheme, setThemeStyle, setTiles, settingsSectionInfo, syncTelegramNow, t, tileMode, toggleExtension, toggleLanguage, updateExtensionConfig, updateLockConfig, webImport } = ctx;

const SettingsSubheading = ({ children }) => (
    <Text
      style={{
        fontWeight: "700",
        color: C.tx,
        fontSize: 14,
        marginTop: 14,
        marginBottom: 6,
      }}
    >
      {children}
    </Text>
  );

const renderAppearanceSettings = () => (
    <>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("العملة")}</Text>
        <M
          t={t("تظهر العملة بجانب المبالغ في الشاشات والتقارير.")}
          s={{ marginVertical: 6 }}
        />
        <Row s={{ justifyContent: "flex-start", flexWrap: "wrap", gap: 8 }}>
          {["SDG", "USD", "SAR", "AED", "EGP", "EUR"].map((code) => (
            <Btn
              key={code}
              t={code}
              c={currency === code ? C.pri : C.mut}
              on={() => setCurrency(code)}
              s={{ minWidth: 72, marginHorizontal: 0 }}
            />
          ))}
        </Row>
        <M t={t("العملة الحالية: {currency}", { currency })} />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("اللغة / Language")}</Text>
        <Btn
          t={t(S.settings?.lang === "en" ? "العربية" : "English")}
          c={C.mut}
          s={{ marginTop: 8 }}
          on={toggleLanguage}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("المظهر وحجم الخط")}</Text>
        <M
          t={t(
            "اختر الوضع وعائلة الألوان، وكبّر الخط إذا كنت تحتاج قراءة أوضح.",
          )}
          s={{ marginVertical: 6 }}
        />
        <Row s={{ gap: 6 }}>
          {[
            ["light", "فاتح"],
            ["dark", "داكن"],
            ["auto", "تلقائي"],
          ].map(([mode, label]) => (
            <Btn
              key={mode}
              t={t(label)}
              c={activeThemeMode === mode ? C.pri : C.mut}
              on={() => setTheme(mode)}
              s={{ flex: 1, minWidth: 0, paddingHorizontal: 6 }}
            />
          ))}
        </Row>
        <M
          t={t("عائلة المظهر")}
          s={{ marginTop: 10, fontWeight: "700", color: C.tx }}
        />
        <ThemePicker
          value={activeThemeStyle}
          mode={C.mode}
          lang={lang}
          onChange={setThemeStyle}
        />
        <M
          t={t("حجم الخط")}
          s={{ marginTop: 10, fontWeight: "700", color: C.tx }}
        />
        <Row s={{ gap: 6 }}>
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
              s={{ flex: 1, minWidth: 0, paddingHorizontal: 6 }}
            />
          ))}
        </Row>
        <M
          t={t("معاينة: هذا النص يتبع حجم الخط المختار.")}
          s={{
            marginTop: 8,
            fontSize: 14,
            color: C.tx,
            backgroundColor: C.soft,
            padding: 10,
            borderRadius: C.radiusSm,
          }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>
          {t("كثافة العرض والبلاطات")}
        </Text>
        <M
          t={t(
            "اضبط حجم صفوف قائمة الديون، واعرضها كبلاطات على الشاشات الكبيرة.",
          )}
          s={{ marginVertical: 6 }}
        />
        <Row s={{ gap: 6, alignItems: "center" }}>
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
        <Text style={{ fontWeight: "700" }}>{t("الملخص والإحصائيات")}</Text>
        <M
          t={t(
            "يفتح زر الملخص نافذة جانبية تبدأ بالملخص، ويمكن الانتقال منها إلى الإحصائيات. لا يُحسب أي منهما أثناء التنقل في التطبيق.",
          )}
          s={{ marginVertical: 6 }}
        />
      </Card>
    </>
  );

const renderSecuritySettings = () => (
    <SecurityCard config={lockConfig} onChange={updateLockConfig} t={t} />
  );

const renderNotificationsSettings = () => (
    <NotificationsCard
      t={t}
      enabled={notificationsEnabled}
      onToggle={setNotificationsEnabled}
      onPermissionChange={onNotificationPermissionChange}
    />
  );

const renderBackupSettings = () => (
    <>
      <SettingsSubheading>{t("النسخ السحابي")}</SettingsSubheading>
      <DropboxCard
        state={S}
        onRestore={restoreDropboxBackup}
        t={t}
        lang={lang}
      />
      <CloudCard
        state={S}
        settings={S.settings}
        lockConfig={lockConfig}
        onSave={saveCloud}
        onRestore={restoreTelegramBackup}
        onSyncNow={syncTelegramNow}
        t={t}
        lang={lang}
      />
      <SettingsSubheading>{t("مزامنة الأجهزة")}</SettingsSubheading>
      <SyncCard state={S} onRestore={restoreLanSync} t={t} lang={lang} />
      <SettingsSubheading>{t("النسخ التلقائية")}</SettingsSubheading>
      <Card>
        <M
          t={t(
            "تُحفظ نسخة يومية تلقائيًا، ويُحتفظ بآخر 7 نسخ. الاستعادة تستبدل البيانات الحالية بعد أخذ نسخة أمان.",
          )}
          s={{ marginVertical: 6 }}
        />
        <Btn
          t={t("عرض النسخ الاحتياطية")}
          c={C.mut}
          on={refreshBackups}
        />
        {backups &&
          (backups.length ? (
            backups.map((item) => (
              <Row key={item.id} s={{ marginTop: 8 }}>
                <M t={dateLabel(item.date)} />
                <Btn
                  t={t("استعادة")}
                  c={G}
                  on={() => restoreBackup(item)}
                />
              </Row>
            ))
          ) : (
            <M
              t={t("لا توجد نسخ احتياطية تلقائية بعد.")}
              s={{ marginTop: 8 }}
            />
          ))}
      </Card>
      <SettingsSubheading>{t("الاستيراد والتصدير")}</SettingsSubheading>
      <Card>
        <Text style={{ fontWeight: "700" }}>
          {webImport
            ? t("استعادة نسخة احتياطية JSON")
            : t("استيراد قاعدة بيانات SQLite")}
        </Text>
        <M
          t={
            webImport
              ? t(
                  "اختر ملف JSON من الكمبيوتر، أو اسحبه وأفلته داخل نافذة التطبيق. استعادة SQLite متاحة على Android فقط.",
                )
              : t(
                  "يدعم .db و.sqlite و.sqlite3 وأي ملف SQLite صالح من مدير ملفات Android.",
                )
          }
          s={{ marginVertical: 6 }}
        />
        <Btn
          t={
            webImport
              ? t("اختيار ملف JSON")
              : t("اختيار ملف قاعدة البيانات")
          }
          s={{ marginTop: 8 }}
          on={() => importDatabase()}
        />
        <Btn
          t={webImport ? t("تصدير JSON") : t("تصدير .db")}
          c={C.mut}
          s={{ marginTop: 8 }}
          on={async () => {
            try {
              const result = await exportDb(
                S,
                t("تصدير قاعدة بيانات دفتر الديون"),
              );
              showAlert(
                t("تم تصدير قاعدة البيانات"),
                t("اسم الملف: {name}\nالموقع: {location}", {
                  name: result.name,
                  location: translateError(lang, result.location),
                }),
              );
            } catch (e) {
              showAlert(t("فشل التصدير"), translateError(lang, e));
            }
          }}
        />
      </Card>
    </>
  );

const renderDataSettings = () => (
    <>
      <SettingsSubheading>{t("سلامة البيانات")}</SettingsSubheading>
      <Card>
        <M
          t={t(
            "افحص البيانات دون تعديلها لاكتشاف المراجع المفقودة أو التواريخ غير الصالحة.",
          )}
          s={{ marginVertical: 6 }}
        />
        <Btn
          t={t("فحص سلامة البيانات")}
          c={C.mut}
          on={() => {
            const issues = inspectState(ref.current);
            showAlert(
              t("فحص سلامة البيانات"),
              issues.length
                ? issues.map(integrityIssueText).join("\n")
                : t("لا توجد مشاكل في سلامة البيانات."),
            );
          }}
        />
      </Card>
      <SettingsSubheading>{t("سجل التدقيق")}</SettingsSubheading>
      <Card>
        <M
          t={t(
            "يسجل من عدّل أو حذف ومتى. يمكنك تعطيله أو مسحه في أي وقت.",
          )}
          s={{ marginVertical: 6 }}
        />
        <M
          t={t("يُحتفظ بآخر {n} حدث. لا يسجل التوكنات أو أسرار الاتصال.", {
            n: AUDIT_LIMIT,
          })}
          s={{ marginBottom: 6, fontSize: 11 }}
        />
        <Row s={{ gap: 8 }}>
          <Btn
            t={
              S.settings?.auditEnabled === false
                ? t("معطّل")
                : t("مفعّل")
            }
            c={S.settings?.auditEnabled === false ? C.mut : C.pri}
            on={() => setAuditEnabled(S.settings?.auditEnabled === false)}
            s={{ flex: 1 }}
          />
          <Btn
            t={t("مسح السجل")}
            c={C.mut}
            on={clearAudit}
            s={{ flex: 1 }}
          />
        </Row>
        <M t={t("اسم المستخدم في السجل")} s={{ marginTop: 10 }} />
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
        {(S.audit || []).length ? (
          [...S.audit]
            .reverse()
            .map((entry) => (
              <View
                key={entry.id}
                style={{
                  paddingVertical: 7,
                  borderTopWidth: 1,
                  borderColor: C.bd,
                  marginTop: 4,
                }}
              >
                <Row>
                  <Text style={{ color: C.tx, fontWeight: "700", flex: 1 }}>
                    {entry.details || entry.action}
                  </Text>
                  <M t={auditStamp(entry.at)} s={{ fontSize: 10 }} />
                </Row>
                <M
                  t={t("{actor} · {action}", {
                    actor: entry.actor || t("المستخدم"),
                    action: auditActionLabel(entry.action || "update"),
                  })}
                  s={{ fontSize: 10 }}
                />
              </View>
            ))
        ) : (
          <M t={t("لا توجد أحداث مسجلة بعد.")} s={{ marginTop: 8 }} />
        )}
      </Card>
      <SettingsSubheading>{t("سلة المحذوفات")}</SettingsSubheading>
      <Card>
        <Row>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("العناصر المحذوفة")}
          </Text>
          <M t={t("{n} عنصر", { n: (S.trash || []).length })} />
        </Row>
        <M
          t={t("لا يُحذف العنصر نهائيًا مباشرة؛ يبقى هنا ويمكن استعادته.")}
          s={{ marginVertical: 6 }}
        />
        <M
          t={t("تُحفظ آخر {n} عنصرًا محذوفًا.", { n: TRASH_LIMIT })}
          s={{ marginBottom: 6, fontSize: 11 }}
        />
        {(S.trash || []).length ? (
          <>
            {S.trash.map((entry) => (
              <Row
                key={entry.id}
                s={{
                  paddingVertical: 7,
                  borderTopWidth: 1,
                  borderColor: C.bd,
                  marginTop: 4,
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
                    s={{ fontSize: 10 }}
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
              s={{ marginTop: 10 }}
            />
          </>
        ) : (
          <M t={t("السلة فارغة.")} s={{ marginTop: 8 }} />
        )}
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
        s={{ marginVertical: 6 }}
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
    : settingsSectionInfo.id === "appearance"
      ? renderAppearanceSettings()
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
  return settingsBody;
};
