import { useEffect, useState } from "react";
import { View } from "react-native";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, In, M, Row } from "./components";
import { Icon } from "./Icon";
import { C, Text } from "./theme";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n.js";
import { logError, noteStep } from "../error-log.js";
import {
  beginDropboxAuth,
  completeDropboxAuth,
  deleteDropboxBackup,
  disconnectDropbox,
  downloadDropboxBackup,
  dropboxEnvAppKey,
  getDropboxAppKey,
  listDropboxBackups,
  readDropboxSession,
  subscribeDropboxSession,
  uploadDropboxBackup,
} from "../dropbox";
import { decryptBackupState, isEncryptedBackup } from "../backup-crypto.js";
import { backupPinModeLabel, isValidBackupPin } from "../backup-pin-core.js";
import {
  FULL_SYNC_FORMAT,
  FULL_SYNC_MAX_BACKUPS_WARNING,
  FULL_SYNC_MAX_BYTES,
  validateFullSyncPayload,
} from "../sync/full-sync-core.js";

const formatDate = (value) => {
  const date = new Date(value || "");
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "";
};

const entryPath = (entry) =>
  entry?.path_lower || entry?.path_display || entry?.path || entry?.name || "";

const formatBytes = (value) => {
  const size = Number(value);
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

export const DropboxCard = ({
  state,
  onRestore,
  onSyncNow,
  onCreateBackup,
  onDeleteBackup,
  onListBackups,
  syncStatus,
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
  t,
  lang,
}) => {
  const [appKey, setAppKey] = useState(dropboxEnvAppKey);
  const [session, setSession] = useState(null);
  const [backups, setBackups] = useState([]);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const desktop = Boolean(globalThis.daftarDesktop?.isDesktop);

  const updateProgress = (value) => {
    const hasRatio = Number.isFinite(Number(value?.value));
    const ratio = hasRatio
      ? Math.max(0, Math.min(1, Number(value.value)))
      : undefined;
    const labels = {
      prepare: t("جارٍ تجهيز البيانات…"),
      encrypt: t("جارٍ التشفير…"),
      sync: t("جارٍ مزامنة الحالة…"),
      download: t("جارٍ تنزيل الحالة…"),
      decrypt: t("جارٍ فك التشفير…"),
      upload: t("جارٍ رفع الحالة…"),
      apply: t("جارٍ استعادة البيانات…"),
      done: t("اكتمل"),
    };
    setProgress((previous) => ({
      value: ratio ?? previous?.value ?? 0,
      label: labels[value?.phase] || previous?.label || t("جارٍ…"),
      detail:
        Number(value?.total) > 0
          ? `${formatBytes(value.loaded) || "0 B"} / ${formatBytes(value.total)}`
          : previous?.detail || "",
    }));
  };
  const updateByteProgress = (phase, value, start, span) => {
    const ratio =
      Number(value?.total) > 0
        ? Math.min(1, Number(value.loaded) / Number(value.total))
        : 0;
    updateProgress({
      phase,
      value: start + span * ratio,
      loaded: value?.loaded,
      total: value?.total,
    });
  };

  const loadBackups = async () => {
    setBusy("list");
    try {
      const nextBackups = onListBackups
        ? await onListBackups()
        : await listDropboxBackups();
      setBackups(Array.isArray(nextBackups) ? nextBackups : []);
      setStatus(t("تم تحديث قائمة نسخ Dropbox."));
    } catch (error) {
      logError(error, "Dropbox list backups");
      setStatus(translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  useEffect(() => {
    let alive = true;
    getDropboxAppKey().then((storedKey) => {
      if (alive) setAppKey(storedKey);
    });
    readDropboxSession().then((current) => {
      if (alive) setSession(current);
    });
    const unsubscribe = subscribeDropboxSession((next) => {
      if (alive) setSession(next);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    (onListBackups ? onListBackups() : listDropboxBackups())
      .then((next) => setBackups(Array.isArray(next) ? next : []))
      .catch(() => {});
  }, [session]);

  const connect = async () => {
    setBusy("connect");
    setStatus("");
    try {
      await beginDropboxAuth();
    } catch (error) {
      logError(error, "Dropbox connect");
      showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const completeManual = async () => {
    if (!String(manualUrl || "").trim()) return;
    setBusy("manual");
    setStatus("");
    try {
      const next = await completeDropboxAuth(manualUrl.trim());
      if (next) {
        setSession(next);
        setManualOpen(false);
        setManualUrl("");
        setStatus(t("تم ربط Dropbox."));
      } else {
        setStatus(t("لم يكتمل الربط. تحقق من الرابط وحاول مرة أخرى."));
      }
    } catch (error) {
      logError(error, "Dropbox manual connect");
      showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const pinState = backupPinModeLabel(backupPinSettings, hasAppLock);
  const remembersPin = Boolean(backupPinSettings?.remember);

  const toggleRemember = async () => {
    setBusy("pin");
    try {
      await setBackupPinRemember?.(!remembersPin);
      setStatus(
        remembersPin ? t("تم إيقاف حفظ رمز النسخ.") : t("تم حفظ رمز النسخ."),
      );
    } catch (error) {
      logError(error, "Dropbox remember pin");
      showAlert(t("تعذّر تحديث حفظ الرمز"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const forgetPin = async () => {
    setBusy("pin");
    try {
      await forgetSavedBackupPin?.();
      setStatus(t("تم حذف الرمز المحفوظ."));
    } catch (error) {
      logError(error, "Dropbox forget pin");
      showAlert(t("تعذّر حذف الرمز المحفوظ"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const useLockPin = async () => {
    setBusy("pin");
    try {
      await useLockPinForBackup?.();
      setStatus(t("سيُستخدم رمز قفل التطبيق للنسخ."));
    } catch (error) {
      logError(error, "Dropbox use lock pin");
      showAlert(t("تعذّر اعتماد رمز القفل"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const changePin = async () => {
    setBusy("pin");
    try {
      const ask = requestBackupSecret || requestLockSecret;
      if (!ask) throw new Error(t("تغيير رمز النسخ غير متاح على هذا الجهاز."));
      let oldPin = String(getBackupPin?.() || "");
      if (!oldPin) {
        oldPin = await ask(
          t("رمز النسخ الحالي"),
          t("أدخل رمز النسخ الحالي المستخدم في نسخك على Dropbox."),
        );
        if (!oldPin) return;
      }
      const first = await ask(
        t("رمز النسخ الجديد"),
        t("أدخل رمزًا جديدًا من 4 إلى 8 أرقام."),
      );
      if (!first) return;
      if (!isValidBackupPin(first)) {
        showAlert(t("رمز غير صالح"), t("استخدم 4 إلى 8 أرقام."));
        return;
      }
      const second = await ask(
        t("تأكيد الرمز الجديد"),
        t("أعد إدخال رمز النسخ الجديد."),
      );
      if (!second) return;
      if (String(first) !== String(second)) {
        showAlert(
          t("الرمزان غير متطابقين"),
          t("أعد المحاولة وأدخل الرمز نفسه في المرتين."),
        );
        return;
      }
      const result = await changeBackupPin?.(first, oldPin);
      rememberBackupPin?.(first);
      showAlert(
        t("تم تغيير رمز النسخ"),
        result?.rotated
          ? t("أُعيد تشفير نسخة المزامنة على Dropbox بالرمز الجديد.")
          : result?.reason === "missing"
            ? t(
                "لا توجد نسخة مزامنة على Dropbox بعد؛ ستُشفَّر النسخة القادمة بالرمز الجديد.",
              )
            : t(
                "النسخ الاحتياطية القديمة تبقى بالرمز القديم؛ استعادتها تحتاج الرمز القديم. أول مزامنة قد تطلب الرمز القديم لفك التشفير.",
              ),
      );
    } catch (error) {
      logError(error, "Dropbox change pin");
      showAlert(t("تعذّر تغيير رمز النسخ"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const upload = async () => {
    setBusy("upload");
    setStatus("");
    setProgress({ value: 0.01, label: t("جارٍ تجهيز النسخة…"), detail: "" });
    try {
      const askPin = requestBackupSecret || requestLockSecret;
      const remembered = String(getBackupPin?.() || "");
      if (!askPin && !remembered)
        throw new Error(t("أدخل رمز PIN لتشفير النسخة الاحتياطية."));
      const pin =
        remembered ||
        (await askPin(
          t("تشفير النسخة الاحتياطية"),
          t(
            "أدخل رمز PIN لتشفير النسخة قبل رفعها إلى Dropbox. لن تتمكن من استعادتها بدون هذا الرمز.",
          ),
        ));
      if (!pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
      if (onCreateBackup) await onCreateBackup(pin, updateProgress);
      else await uploadDropboxBackup(state, { pin });
      rememberBackupPin?.(pin);
      updateProgress({ phase: "done", value: 1 });
      await loadBackups();
      setStatus(t("تم رفع النسخة إلى Dropbox."));
    } catch (error) {
      logError(error, "Dropbox backup");
      setProgress(null);
      showAlert(t("تعذّر النسخ إلى Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const sync = async () => {
    setBusy("sync");
    setStatus("");
    setProgress({
      value: 0.01,
      label: t("جارٍ مزامنة الحالة…"),
      detail: "",
    });
    try {
      if (!onSyncNow) throw new Error(t("المزامنة غير مهيأة بعد."));
      const askPin = requestBackupSecret || requestLockSecret;
      const remembered = String(getBackupPin?.() || "");
      const pin =
        remembered ||
        (askPin
          ? await askPin(
              t("مزامنة Dropbox"),
              t("أدخل رمز PIN لفك تشفير الحالة ومزامنتها."),
            )
          : "");
      if (!pin && askPin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
      const result = await onSyncNow(pin, updateProgress);
      rememberBackupPin?.(pin);
      updateProgress({ phase: "done", value: 1 });
      await loadBackups();
      setStatus(
        result?.adopted
          ? t("تم اعتماد نسخة Dropbox الأحدث.")
          : result?.pushed
            ? t("تم رفع أحدث نسخة من هذا الجهاز.")
            : t("الحالة متزامنة بالفعل."),
      );
      if (result?.conflict?.total)
        showAlert(
          t("تم اعتماد نسخة أحدث من Dropbox"),
          t(
            result.conflict.saved === "dropbox"
              ? "كانت نسختك المحلية تحتوي {total} عنصرًا غير موجود في النسخة المعتمدة ({pays} دفعة، {debts} دين، {contacts} زبون)، فحُفظت في النسخ الاحتياطية باسم {name}. يمكنك استعادتها من «النسخ الاحتياطية» إن كانت هي الصحيحة."
              : "كانت نسختك المحلية تحتوي {total} عنصرًا غير موجود في النسخة المعتمدة ({pays} دفعة، {debts} دين، {contacts} زبون). {saved}",
            {
              total: result.conflict.total,
              pays: result.conflict.pays,
              debts: result.conflict.debts,
              contacts: result.conflict.contacts,
              name: result.conflict.name,
              saved:
                result.conflict.saved === "local"
                  ? t("حُفظت نسخة على هذا الجهاز فقط.")
                  : t(
                      "لم تُحفظ نسخة احتياطية تلقائيًا؛ صدّر نسخة من بياناتك الآن قبل المتابعة.",
                    ),
            },
          ),
        );
    } catch (error) {
      logError(error, "Dropbox sync");
      setProgress(null);
      showAlert(t("تعذّر مزامنة Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const restore = async (entry) => {
    setBusy(`restore:${entryPath(entry)}`);
    setStatus("");
    setProgress({
      value: 0.01,
      label: t("جارٍ تنزيل النسخة…"),
      detail: "",
    });
    try {
      const askBackupPin = requestBackupSecret || requestLockSecret;
      if (!askBackupPin)
        throw new Error(t("أدخل رمز PIN لفك تشفير النسخة الاحتياطية."));
      const pin = await askBackupPin(
        t("فك تشفير النسخة الاحتياطية"),
        t("أدخل رمز PIN الخاص بالنسخة الاحتياطية لاستعادتها."),
      );
      if (!pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
      const raw = await downloadDropboxBackup(entryPath(entry), {
        size: entry.size,
        onProgress: (value) =>
          updateByteProgress("download", value, 0.02, 0.68),
      });
      if (raw.length > FULL_SYNC_MAX_BYTES)
        throw new Error(
          t("حجم بيانات المزامنة أكبر من الحد المسموح (8 ميجابايت)."),
        );
      updateProgress({ phase: "apply", value: 0.78 });
      const encrypted = isEncryptedBackup(raw);
      noteStep("restore.mode", {
        entry: entry?.name || "",
        mode: encrypted ? "encrypted" : "plain",
        bytes: raw.length,
        hasPin: Boolean(pin),
      });
      const payload = encrypted
        ? await decryptBackupState(raw, pin)
        : JSON.parse(raw);
      const fullSync = payload?.format === FULL_SYNC_FORMAT;
      noteStep("restore.payload", {
        format: String(payload?.format || ""),
        revision: Number(payload?.revision) || 0,
      });
      const incoming = fullSync
        ? validateFullSyncPayload(payload, { allowOtherLedger: true }).state
        : payload?.state && payload?.format
          ? payload.state
          : payload;
      updateProgress({ phase: "apply", value: 0.9 });
      const restored = await onRestore({
        state: incoming,
        name: entry.name,
        verified: encrypted || fullSync,
      });
      if (restored === false) {
        setProgress(null);
        return;
      }
      updateProgress({ phase: "done", value: 1 });
    } catch (error) {
      logError(error, "Dropbox restore");
      setProgress(null);
      showAlert(t("تعذّر الاستعادة من Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const deleteEntry = (entry) => {
    const path = entryPath(entry);
    if (!path) return;
    const key = `delete:${path}`;
    const lastBackup = backups.length <= 1;
    showAlert(
      t("حذف النسخة"),
      [
        t("سيتم حذف النسخة {name} من Dropbox نهائيًا. هل تريد المتابعة؟", {
          name: entry.name || t("نسخة احتياطية"),
        }),
        lastBackup ? t("هذه آخر نسخة احتياطية. سيتم حذفها نهائيًا.") : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("حذف"),
          style: "destructive",
          onPress: async () => {
            if (requestLockPin) {
              const unlocked = await requestLockPin(
                t("تأكيد حذف النسخة"),
                t("أدخل رمز PIN الخاص بهذا الجهاز لتأكيد حذف النسخة نهائيًا."),
              );
              if (!unlocked) return;
            }
            setBusy(key);
            setStatus("");
            try {
              if (onDeleteBackup) await onDeleteBackup(path);
              else await deleteDropboxBackup(path);
              setBackups((current) =>
                current.filter((item) => entryPath(item) !== path),
              );
              setStatus(t("تم حذف النسخة من Dropbox."));
            } catch (error) {
              logError(error, "Dropbox delete backup");
              showAlert(t("تعذّر حذف النسخة"), translateError(lang, error));
            } finally {
              setBusy("");
            }
          },
        },
      ],
    );
  };

  const disconnect = async () => {
    setBusy("disconnect");
    try {
      await disconnectDropbox();
      setSession(null);
      setBackups([]);
      setStatus(t("تم فصل Dropbox."));
    } catch (error) {
      logError(error, "Dropbox disconnect");
      showAlert(t("تعذّر فصل Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  return (
    <Card>
      <M
        t={t(
          "اربط حساب Dropbox لمزامنة الحالة بين أجهزتك ورفع نسخ احتياطية مشفرة. المزامنة تحتفظ بنسخة حالة واحدة، والأحدث يفوز عند التعارض. لا تُحفظ كلمة مرور Dropbox داخل التطبيق.",
        )}
        s={{ marginVertical: 8 }}
      />
      <Row s={{ marginTop: 4, gap: 8, alignItems: "flex-start" }}>
        <Icon
          name="lock"
          size={12}
          color={C.priText}
          style={{ marginTop: 4 }}
        />
        <M
          t={t(
            "الحالة والنسخ تُشفّر بـPIN قبل رفعها إلى Dropbox. احتفظ بالرمز للاستعادة على جهاز آخر.",
          )}
          s={{ flex: 1, fontSize: 12, color: C.priText }}
        />
      </Row>
      {!appKey ? (
        <M
          t={t(
            "خدمة Dropbox غير مهيأة في هذا الإصدار. حدّث التطبيق ثم حاول مرة أخرى.",
          )}
          s={{ marginTop: 4 }}
        />
      ) : (
        <>
          {session ? (
            <>
              <M
                t={t("متصل: {name}", {
                  name:
                    session.account?.name ||
                    session.account?.email ||
                    "Dropbox",
                })}
                s={{ marginTop: 8 }}
              />
              <ButtonRow style={{ marginTop: 8 }}>
                <ActionButton
                  label={t("مزامنة الآن")}
                  variant="primary"
                  onPress={sync}
                  disabled={!!busy}
                />
                <ActionButton
                  label={t("إنشاء نسخة كاملة")}
                  variant="secondary"
                  onPress={upload}
                  disabled={!!busy}
                />
                <ActionButton
                  label={t("تحديث القائمة")}
                  variant="secondary"
                  onPress={loadBackups}
                  disabled={!!busy}
                />
              </ButtonRow>
              {progress ? (
                <View style={{ marginTop: 12, gap: 4 }}>
                  <M t={progress.label} s={{ fontWeight: "700" }} />
                  <View
                    style={{
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: C.divider,
                      overflow: "hidden",
                    }}
                  >
                    <View
                      style={{
                        width: `${Math.round((progress.value || 0) * 100)}%`,
                        height: "100%",
                        backgroundColor: C.pri,
                      }}
                    />
                  </View>
                  <M
                    t={
                      progress.detail ||
                      `${Math.round((progress.value || 0) * 100)}%`
                    }
                    s={{ fontSize: 12 }}
                  />
                </View>
              ) : null}
              {syncStatus ? (
                <View style={{ marginTop: 8, gap: 4 }}>
                  <M
                    t={t("آخر مزامنة: {date}", {
                      date: syncStatus.lastSyncAt
                        ? formatDate(syncStatus.lastSyncAt)
                        : t("لم تتم بعد"),
                    })}
                  />
                  <M
                    t={t("آخر نسخة كاملة: {date}", {
                      date: syncStatus.lastBackupAt
                        ? formatDate(syncStatus.lastBackupAt)
                        : t("لم تتم بعد"),
                    })}
                  />
                </View>
              ) : null}
              <View style={{ marginTop: 16, gap: 4 }}>
                <Row>
                  <M t={t("رمز تشفير النسخ")} s={{ fontWeight: "800" }} />
                </Row>
                <M
                  t={
                    pinState === "custom"
                      ? t("رمز النسخ مختلف عن رمز قفل التطبيق.")
                      : pinState === "lock"
                        ? t("يُستخدم رمز قفل التطبيق نفسه.")
                        : t("قفل التطبيق متوقف؛ رمز النسخ مطلوب في كل مرة.")
                  }
                />
                {pinState === "lock" ? (
                  <M
                    t={t(
                      "من يعرف رمز فتح التطبيق يستطيع فك تشفير نسخ Dropbox. اختر رمزًا مختلفًا إن أردت فصلًا بينهما.",
                    )}
                    s={{ fontSize: 12 }}
                  />
                ) : null}
                <M
                  t={t("حفظ الرمز على هذا الجهاز: {state}", {
                    state: remembersPin ? t("مفعّل") : t("متوقف"),
                  })}
                  s={{ marginTop: 8 }}
                />
                <M
                  t={t(
                    "يُحفظ الرمز في التخزين الآمن للنظام. من يفتح جهازك ويصل إلى Dropbox يستطيع فك تشفير نسخك دون معرفة الرمز.",
                  )}
                  s={{ fontSize: 12 }}
                />
                <ButtonRow style={{ marginTop: 8 }}>
                  <ActionButton
                    label={
                      remembersPin ? t("إيقاف الحفظ") : t("حفظ الرمز تلقائيًا")
                    }
                    variant={remembersPin ? "secondary" : "primary"}
                    onPress={toggleRemember}
                    disabled={!!busy}
                  />
                  {remembersPin ? (
                    <ActionButton
                      label={t("حذف الرمز المحفوظ")}
                      variant="danger"
                      onPress={forgetPin}
                      disabled={!!busy}
                    />
                  ) : null}
                  <ActionButton
                    label={t("تغيير رمز النسخ")}
                    variant="secondary"
                    onPress={changePin}
                    disabled={!!busy}
                  />
                  {hasAppLock && pinState === "custom" ? (
                    <ActionButton
                      label={t("استخدام رمز القفل")}
                      variant="secondary"
                      onPress={useLockPin}
                      disabled={!!busy}
                    />
                  ) : null}
                </ButtonRow>
                <M
                  t={t(
                    "تغيير الرمز لا يعيد تشفير النسخ الاحتياطية القديمة؛ استعادتها تحتاج الرمز القديم.",
                  )}
                  s={{ fontSize: 12 }}
                />
              </View>
              {backups.length > FULL_SYNC_MAX_BACKUPS_WARNING ? (
                <M
                  t={t(
                    "لديك {n} نسخ احتياطية. يُفضّل حذف النسخ القديمة، لكن التطبيق لا يحذف أي نسخة تلقائيًا.",
                    { n: backups.length },
                  )}
                  s={{
                    color: C.dangerText || "#b91c1c",
                    fontWeight: "700",
                    marginTop: 8,
                  }}
                />
              ) : null}
              {backups.length ? (
                backups.map((entry) => (
                  <Row key={entryPath(entry)} s={{ marginTop: 8, gap: 8 }}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ color: C.tx, fontSize: 13 }}>
                        {entry.name}
                      </Text>
                      <M
                        t={[
                          formatDate(entry.server_modified),
                          formatBytes(entry.size),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      />
                    </View>
                    <ActionButton
                      label={t("استعادة")}
                      variant="success"
                      size="sm"
                      onPress={() => restore(entry)}
                      disabled={!!busy}
                      style={{ flexGrow: 0, minWidth: 92 }}
                    />
                    <ActionButton
                      label={
                        busy === `delete:${entryPath(entry)}`
                          ? t("جارٍ…")
                          : t("حذف")
                      }
                      variant="danger"
                      size="sm"
                      onPress={() => deleteEntry(entry)}
                      disabled={!!busy}
                      style={{ flexGrow: 0, minWidth: 72 }}
                    />
                  </Row>
                ))
              ) : (
                <M t={t("لا توجد نسخ في Dropbox بعد.")} s={{ marginTop: 8 }} />
              )}
              <ActionButton
                label={t("فصل Dropbox")}
                variant="secondary"
                onPress={disconnect}
                disabled={!!busy}
                style={{ marginTop: 8 }}
              />
            </>
          ) : (
            <>
              <ActionButton
                label={t("ربط Dropbox")}
                variant="primary"
                onPress={connect}
                disabled={!!busy}
                style={{ marginTop: 8 }}
              />
              {desktop && (
                <ActionButton
                  label={t("إكمال الربط يدويًا")}
                  variant="secondary"
                  onPress={() => setManualOpen((value) => !value)}
                  disabled={!!busy}
                  style={{ marginTop: 8 }}
                />
              )}
              {desktop && manualOpen && (
                <>
                  <In
                    value={manualUrl}
                    onChangeText={setManualUrl}
                    placeholder={t("الصق رابط التحويل من المتصفح هنا")}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <ActionButton
                    label={busy === "manual" ? t("جارٍ…") : t("إكمال الربط")}
                    variant="primary"
                    onPress={completeManual}
                    disabled={!!busy || !manualUrl.trim()}
                    style={{ marginTop: 8 }}
                  />
                </>
              )}
            </>
          )}
        </>
      )}
      {status ? <M t={status} s={{ marginTop: 8 }} /> : null}
    </Card>
  );
};
