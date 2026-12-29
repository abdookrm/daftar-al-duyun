import { useEffect, useState } from "react";
import { TouchableOpacity as T, View } from "react-native";
import { ActionButton } from "./ActionButton";
import { Btn, Card, M, Row, Sheet } from "./components";
import { C, G, Text } from "./theme";
import { dateLabel } from "../format";
import { exportDb } from "../dbfile";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n.js";
import {
  disconnectDropbox,
  readDropboxSession,
  subscribeDropboxSession,
} from "../dropbox";
import { clearSyncPairing, readSyncPairing } from "../sync-pairing";
import { TelegramControlCard } from "./TelegramControlCard";
import { DropboxCard } from "./DropboxCard";
import { SyncCard } from "./SyncCard";
import { ExperimentalFeatureNotice } from "./ExperimentalFeatureNotice";
import { isExperimentalMacFeatureDisabled } from "../experimental";

const StatusDot = ({ linked }) => (
  <View
    style={{
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: linked ? G : C.mut,
      marginEnd: 8,
    }}
  />
);

const ServiceRow = ({
  linked,
  name,
  status,
  detail,
  description,
  action,
  onPress,
  onNamePress,
  hint,
  showDot = true,
  disabled = false,
}) => {
  const open = disabled ? undefined : onNamePress || onPress;
  return (
    <Row
      s={{
        alignItems: "stretch",
        borderTopWidth: 1,
        borderColor: C.divider,
        gap: 12,
      }}
    >
      <T
        disabled={!open}
        onPress={open}
        accessibilityRole={open ? "button" : undefined}
        accessibilityLabel={open ? name : undefined}
        activeOpacity={0.78}
        style={{
          flex: 1,
          minWidth: 0,
          justifyContent: "center",
          paddingVertical: 12,
        }}
      >
        {!!description && (
          <M
            t={description}
            s={{ fontSize: 12, color: C.mut, marginBottom: 4 }}
          />
        )}
        <Row s={{ justifyContent: "flex-start", gap: 8 }}>
          {showDot ? <StatusDot linked={linked} /> : null}
          <Text
            style={{
              color: C.tx,
              fontWeight: "700",
              textDecorationLine: onNamePress ? "underline" : "none",
            }}
          >
            {name}
          </Text>
          <Text
            style={{
              color: linked ? G : C.mut,
              fontSize: 12,
              fontWeight: "700",
            }}
          >
            {status}
          </Text>
        </Row>
        <M t={detail} s={{ marginTop: 4, fontSize: 12 }} />
        {!!hint && (
          <M
            t={hint}
            s={{
              marginTop: 4,
              fontSize: 12,
              color: C.priText,
              fontWeight: "700",
            }}
          />
        )}
      </T>
      <ActionButton
        label={action}
        variant={linked ? "secondary" : "primary"}
        size="sm"
        onPress={onPress}
        disabled={disabled}
        style={{
          minWidth: 76,
          flexGrow: 0,
          flexShrink: 0,
          alignSelf: "center",
        }}
      />
    </Row>
  );
};

export const BackupSettings = ({
  state,
  backups,
  lockConfig,
  lang,
  t,
  webImport,
  onRefreshBackups,
  onRestoreBackup,
  onRestoreDropboxBackup,
  onRestoreLanSync,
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
  onSaveCloud,
  onSyncDropboxNow,
  onCreateDropboxBackup,
  onDeleteDropboxBackup,
  onListDropboxBackups,
  dropboxSyncStatus,
  onImportDatabase,
}) => {
  const [dropboxSession, setDropboxSession] = useState(null);
  const [lanPairing, setLanPairing] = useState(null);
  const [service, setService] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    readDropboxSession()
      .then((session) => {
        if (alive) setDropboxSession(session);
      })
      .catch(() => {});
    const unsubscribe = subscribeDropboxSession((session) => {
      if (alive) setDropboxSession(session);
    });
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, []);

  const refreshLanPairing = () => {
    readSyncPairing()
      .then(setLanPairing)
      .catch(() => {});
  };

  useEffect(() => {
    refreshLanPairing();
  }, []);

  const openService = (id) => {
    if (id === "dropbox" && isExperimentalMacFeatureDisabled("dropbox")) return;
    if (id === "lan" && isExperimentalMacFeatureDisabled("lanSync")) return;
    setService(id);
    if (id === "lan") refreshLanPairing();
    if (id === "local") onRefreshBackups?.();
  };

  const closeService = () => {
    setService(null);
    refreshLanPairing();
  };

  const cloud = state?.settings?.cloud || {};

  const disconnectService = async (id) => {
    if (busy) return;
    setBusy(id);
    try {
      if (id === "dropbox") {
        await disconnectDropbox();
        setDropboxSession(null);
      } else if (id === "lan") {
        await clearSyncPairing();
        setLanPairing(null);
      }
    } catch (error) {
      showAlert(t("تعذّر إلغاء الربط"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const telegramLinked = Boolean(
    cloud.telegramDeviceToken &&
    (cloud.telegramChatId || cloud.telegramChatTitle),
  );
  const telegramDetail = telegramLinked
    ? cloud.telegramChatTitle || t("محادثة تيليجرام")
    : t("حساب تيليجرام للإشعارات والتنبيهات.");

  const dropboxDisabled = isExperimentalMacFeatureDisabled("dropbox");
  const lanDisabled = isExperimentalMacFeatureDisabled("lanSync");
  const dropboxAccount = dropboxSession?.account || {};
  const dropboxLinked = Boolean(dropboxSession?.refreshToken);
  const dropboxDetail = dropboxDisabled
    ? t("Dropbox معطّل في النسخة التجريبية لنظام macOS.")
    : dropboxLinked
      ? dropboxAccount.name || dropboxAccount.email || t("حساب Dropbox")
      : t("اربط حسابك لرفع نسخة سحابية مشفرة.");

  const lanLinked = Boolean(lanPairing?.pairing);
  const lanDetail = lanDisabled
    ? t("مزامنة الأجهزة معطّلة في النسخة التجريبية لنظام macOS.")
    : lanLinked
      ? t("{host}:{port} · {role}", {
          host: lanPairing.host,
          port: lanPairing.port,
          role: lanPairing.role === "host" ? t("جهاز مضيف") : t("جهاز ضيف"),
        })
      : t("ابدأ من أحد الجهازين ثم امسح رمز الاقتران.");

  const availableServices = [
    { linked: dropboxLinked, disabled: dropboxDisabled },
    { linked: lanLinked, disabled: lanDisabled },
  ].filter((item) => !item.disabled);
  const linkedCount = availableServices.filter((item) => item.linked).length;
  const actionLabel = (id, linked) =>
    busy === id ? t("جارٍ…") : linked ? t("إلغاء الربط") : t("ربط");

  const serviceTitle = {
    dropbox: t("Dropbox"),
    telegram: t("تيليجرام"),
    lan: t("مزامنة الأجهزة"),
    local: t("النسخ التلقائية"),
    transfer: t("الاستيراد والتصدير"),
  }[service];

  const renderService = () => {
    if (service === "dropbox" && dropboxDisabled)
      return (
        <ExperimentalFeatureNotice
          t={t}
          title="Dropbox معطّل في النسخة التجريبية"
          message="تم تعطيل ربط Dropbox مؤقتًا لتجنب مشاكل العودة إلى التطبيق وتسجيل الدخول على macOS."
        />
      );
    if (service === "lan" && lanDisabled)
      return (
        <ExperimentalFeatureNotice
          t={t}
          title="مزامنة الأجهزة معطّلة في النسخة التجريبية"
          message="تم تعطيل استقبال المزامنة المحلية مؤقتًا لتجنب مشاكل صلاحيات الشبكة والجدار الناري على macOS."
        />
      );
    if (service === "dropbox")
      return (
        <DropboxCard
          state={state}
          onRestore={onRestoreDropboxBackup}
          onSyncNow={onSyncDropboxNow}
          onCreateBackup={onCreateDropboxBackup}
          onDeleteBackup={onDeleteDropboxBackup}
          onListBackups={onListDropboxBackups}
          syncStatus={dropboxSyncStatus}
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
          t={t}
          lang={lang}
        />
      );
    if (service === "telegram")
      return (
        <TelegramControlCard
          state={state}
          settings={state.settings}
          onSave={onSaveCloud}
          t={t}
          lang={lang}
        />
      );
    if (service === "lan")
      return (
        <SyncCard
          state={state}
          onRestore={onRestoreLanSync}
          t={t}
          lang={lang}
        />
      );
    if (service === "local")
      return (
        <Card>
          <M
            t={t(
              "تُحفظ نسخة يومية تلقائيًا، ويُحتفظ بآخر 7 نسخ. الاستعادة تستبدل البيانات الحالية بعد أخذ نسخة أمان.",
            )}
            s={{ marginTop: 4, marginBottom: 12 }}
          />
          <Btn
            t={t("عرض النسخ الاحتياطية")}
            c={C.mut}
            on={onRefreshBackups}
            s={{ alignSelf: "stretch", maxWidth: "100%" }}
          />
          {backups &&
            (backups.length ? (
              backups.map((item) => (
                <Row key={item.id} s={{ marginTop: 8 }}>
                  <M t={dateLabel(item.date)} />
                  <Btn
                    t={t("استعادة")}
                    c={G}
                    on={() => onRestoreBackup(item)}
                    s={{ minWidth: 86, maxWidth: 120 }}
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
      );
    if (service === "transfer") {
      const runExport = async (compat) => {
        try {
          const result = await exportDb(
            state,
            t(
              compat
                ? "تصدير قاعدة بيانات متوافقة مع الإصدار القديم"
                : "تصدير قاعدة بيانات دفتر الديون",
            ),
            { compat },
          );
          showAlert(
            t("تم تصدير قاعدة البيانات"),
            t("اسم الملف: {name}\nالموقع: {location}", {
              name: result.name,
              location: translateError(lang, result.location),
            }),
          );
        } catch (error) {
          showAlert(t("فشل التصدير"), translateError(lang, error));
        }
      };
      return (
        <Card>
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
            s={{ marginTop: 4, marginBottom: 12 }}
          />
          <Btn
            t={
              webImport ? t("اختيار ملف JSON") : t("اختيار ملف قاعدة البيانات")
            }
            on={() => onImportDatabase()}
            s={{ alignSelf: "stretch", maxWidth: "100%" }}
          />
          <Btn
            t={webImport ? t("تصدير JSON") : t("تصدير .db")}
            c={C.mut}
            s={{
              alignSelf: "stretch",
              maxWidth: "100%",
              marginTop: 8,
            }}
            on={() => runExport(false)}
          />
          {webImport ? null : (
            <Btn
              t={t("تصدير .db متوافق v8")}
              c={C.mut}
              s={{ alignSelf: "stretch", maxWidth: "100%", marginTop: 8 }}
              on={() => runExport(true)}
            />
          )}
          {webImport ? null : (
            <M
              t={t(
                "ملف v8 يفتح في التطبيق القديم، لكنه لا يحفظ: التصنيف، وبيانات الدين المعدوم، وهاتف الزبون، وحالة الأرشفة، وطريقة الدفع، ورقم العملية.",
              )}
              s={{ marginTop: 8 }}
            />
          )}
        </Card>
      );
    }
    return null;
  };

  return (
    <>
      <Card>
        <Row>
          <Text style={{ color: C.tx, fontWeight: "800", fontSize: 15 }}>
            {t("النسخ والمزامنة")}
          </Text>
          <M
            t={t("{n} من {total} مرتبطة", {
              n: linkedCount,
              total: availableServices.length,
            })}
            s={{ fontWeight: "700" }}
          />
        </Row>
        <M
          t={t(
            "اضغط على بطاقة الخدمة لعرض خياراتها، أو استخدم زر إلغاء الربط لفصلها.",
          )}
          s={{ marginTop: 4, marginBottom: 4 }}
        />
        <ServiceRow
          linked={dropboxLinked}
          name={t("Dropbox")}
          status={
            dropboxDisabled
              ? t("معطّل")
              : dropboxLinked
                ? t("مرتبط")
                : t("غير مرتبط")
          }
          detail={dropboxDetail}
          description={t(
            "مزامنة مشفرة بين الأجهزة عبر حساب Dropbox. تحتاج إنترنت ورمز PIN، ولا تعمل دون ربط الحساب.",
          )}
          hint={!dropboxDisabled && dropboxLinked ? t("عرض الإعدادات") : ""}
          action={
            dropboxDisabled
              ? t("غير متاح")
              : actionLabel("dropbox", dropboxLinked)
          }
          disabled={dropboxDisabled}
          showDot={!dropboxDisabled}
          onPress={
            dropboxLinked
              ? () => disconnectService("dropbox")
              : () => openService("dropbox")
          }
          onNamePress={() => openService("dropbox")}
        />
        <ServiceRow
          linked={lanLinked}
          name={t("مزامنة الأجهزة")}
          status={
            lanDisabled ? t("معطّل") : lanLinked ? t("مرتبط") : t("غير مرتبط")
          }
          detail={lanDetail}
          description={t(
            "مزامنة مباشرة بين جهازين على نفس شبكة Wi-Fi. لا تعمل عبر الإنترنت أو بين شبكتين مختلفتين.",
          )}
          hint={!lanDisabled && lanLinked ? t("عرض الإعدادات") : ""}
          action={lanDisabled ? t("غير متاح") : actionLabel("lan", lanLinked)}
          disabled={lanDisabled}
          showDot={!lanDisabled}
          onPress={
            lanLinked
              ? () => disconnectService("lan")
              : () => openService("lan")
          }
          onNamePress={() => openService("lan")}
        />
      </Card>

      <Card>
        <Text style={{ color: C.tx, fontWeight: "800", fontSize: 15 }}>
          {t("الإشعارات")}
        </Text>
        <M
          t={t(
            "تيليجرام للإشعارات والتنبيهات وملخص Mini App فقط، وليس للنسخ الاحتياطي.",
          )}
          s={{ marginTop: 4, marginBottom: 4 }}
        />
        <ServiceRow
          linked={telegramLinked}
          name={t("تيليجرام")}
          status={telegramLinked ? t("مرتبط") : t("غير مرتبط")}
          detail={telegramDetail}
          description={t(
            "اربط حسابك لتصلك الإشعارات والتنبيهات، ويعرض Mini App ملخصًا تجميعيًا فقط.",
          )}
          hint={telegramLinked ? t("عرض الإعدادات") : ""}
          action={telegramLinked ? t("إدارة") : t("ربط")}
          onPress={() => openService("telegram")}
          onNamePress={() => openService("telegram")}
        />
      </Card>

      <Card>
        <Text style={{ color: C.tx, fontWeight: "800", fontSize: 15 }}>
          {t("النسخ المحلي")}
        </Text>
        <M
          t={t("نسخ تلقائية يومية، واستيراد أو تصدير يدوي للبيانات.")}
          s={{ marginTop: 4, marginBottom: 4 }}
        />
        <ServiceRow
          linked={false}
          showDot={false}
          name={t("النسخ التلقائية")}
          status={t("محلي")}
          detail={t("آخر 7 نسخ محفوظة محليًا.")}
          description={t(
            "نسخ يومية على هذا الجهاز فقط. لا تنتقل تلقائيًا إلى جهاز آخر.",
          )}
          action={t("إدارة")}
          onPress={() => openService("local")}
        />
        <ServiceRow
          linked={false}
          showDot={false}
          name={t("الاستيراد والتصدير")}
          status={webImport ? t("JSON") : t("JSON وSQLite")}
          detail={t("نسخ احتياطي يدوي للبيانات.")}
          description={t(
            "نقل يدوي عبر JSON أو SQLite. الاستعادة تستبدل البيانات الحالية بعد نسخة أمان.",
          )}
          action={t("إدارة")}
          onPress={() => openService("transfer")}
        />
      </Card>

      {service ? (
        <Sheet
          onClose={closeService}
          title={serviceTitle}
          closeLabel={t("إغلاق")}
        >
          {renderService()}
        </Sheet>
      ) : null}
    </>
  );
};
