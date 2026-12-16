import { useEffect, useState } from "react";
import { View } from "react-native";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, In, M, Row } from "./components";
import { Icon } from "./Icon";
import { C, Text } from "./theme";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n.js";
import { logError } from "../error-log.js";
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

const formatDate = (value) => {
  const date = new Date(value || "");
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "";
};

const entryPath = (entry) =>
  entry?.path_lower ||
  entry?.path_display ||
  entry?.path ||
  entry?.name ||
  "";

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
  onListSyncBases,
  onRestoreSyncBase,
  onLeaseBackup,
  onReleaseBackup,
  onResolveConflict,
  syncStatus,
  requestLockPin,
  requestLockSecret,
  requestBackupSecret,
  t,
  lang,
}) => {
  const [appKey, setAppKey] = useState(dropboxEnvAppKey);
  const [session, setSession] = useState(null);
  const [backups, setBackups] = useState([]);
  const [syncBases, setSyncBases] = useState([]);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [progress, setProgress] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const desktop = Boolean(globalThis.daftarDesktop?.isDesktop);

  const updateProgress = (value) => {
    const ratio = Math.max(0, Math.min(1, Number(value?.value) || 0));
    const labels = {
      sync: t("جارٍ مزامنة التغييرات…"),
      base: t("جارٍ رفع النسخة…"),
      manifest: t("جارٍ تثبيت النسخة…"),
      download: t("جارٍ تنزيل النسخة…"),
      apply: t("جارٍ استعادة البيانات…"),
      done: t("اكتمل"),
    };
    setProgress({
      value: ratio,
      label: labels[value?.phase] || t("جارٍ…"),
      detail:
        Number(value?.total) > 0
          ? `${formatBytes(value.loaded) || "0 B"} / ${formatBytes(value.total)}`
          : "",
    });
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
      const [nextBackups, nextSyncBases] = await Promise.all([
        listDropboxBackups(),
        onListSyncBases ? onListSyncBases().catch(() => []) : [],
      ]);
      setBackups(nextBackups);
      setSyncBases(Array.isArray(nextSyncBases) ? nextSyncBases : []);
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
    Promise.all([
      listDropboxBackups().catch(() => []),
      onListSyncBases ? onListSyncBases().catch(() => []) : [],
    ])
      .then(([nextBackups, nextSyncBases]) => {
        setBackups(nextBackups);
        setSyncBases(Array.isArray(nextSyncBases) ? nextSyncBases : []);
      })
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

  const upload = async () => {
    setBusy("upload");
    setStatus("");
    setProgress({ value: 0.01, label: t("جارٍ تجهيز النسخة…"), detail: "" });
    try {
      if (!requestLockSecret)
        throw new Error(t("أدخل رمز PIN لتشفير النسخة الاحتياطية."));
      const pin = await requestLockSecret(
        t("تشفير النسخة الاحتياطية"),
        t(
          "أدخل رمز PIN لتشفير النسخة قبل رفعها إلى Dropbox. لن تتمكن من استعادتها بدون هذا الرمز.",
        ),
      );
      if (!pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
      if (onCreateBackup) await onCreateBackup(pin, updateProgress);
      else await uploadDropboxBackup(state, { pin });
      updateProgress({ phase: "done", value: 1 });
      setStatus(t("تم رفع النسخة إلى Dropbox."));
      await loadBackups();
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
      label: t("جارٍ مزامنة التغييرات…"),
      detail: "",
    });
    try {
      if (!onSyncNow) throw new Error(t("المزامنة غير مهيأة بعد."));
      const askPin = requestLockSecret || requestLockPin;
      const pin = askPin
        ? await askPin(
            t("مزامنة Dropbox"),
            t("أدخل رمز PIN لفك تشفير المزامنة ورفع التغييرات."),
          )
        : "";
      if (askPin && !pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
      const result = await onSyncNow(pin, updateProgress);
      updateProgress({ phase: "done", value: 1 });
      setStatus(
        result?.pushed
          ? t("تمت مزامنة التغييرات المحلية.")
          : t("لا توجد تغييرات محلية جديدة."),
      );
      await loadBackups();
    } catch (error) {
      logError(error, "Dropbox sync");
      setProgress(null);
      showAlert(t("تعذّر مزامنة Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const resolveConflict = async (entry, choice) => {
    const key = `conflict:${entry.entityUuid}:${entry.remote?.opId || ""}`;
    setBusy(key);
    setStatus("");
    try {
      if (!onResolveConflict) throw new Error(t("حل التعارضات غير مهيأ بعد."));
      await onResolveConflict(entry, choice);
      setStatus(t("تم حل التعارض."));
    } catch (error) {
      logError(error, "Dropbox resolve conflict");
      showAlert(t("تعذّر حل التعارض"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const restore = async (entry) => {
    setBusy(`restore:${entry.path_lower || entry.name}`);
    setStatus("");
    setProgress({
      value: 0.01,
      label: t("جارٍ تنزيل النسخة…"),
      detail: "",
    });
    const path = entry.path_lower || entry.path_display;
    try {
      await onLeaseBackup?.(path);
      const askBackupPin = requestBackupSecret || requestLockSecret;
      if (!askBackupPin)
        throw new Error(t("أدخل رمز PIN لفك تشفير النسخة الاحتياطية."));
      const pin = await askBackupPin(
        t("فك تشفير النسخة الاحتياطية"),
        t("أدخل رمز PIN الخاص بالنسخة الاحتياطية لاستعادتها."),
      );
      if (!pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
      const raw = await downloadDropboxBackup(
        entry.path_lower || entry.path_display,
        {
          onProgress: (value) =>
            updateByteProgress("download", value, 0.02, 0.68),
        },
      );
      updateProgress({ phase: "apply", value: 0.78 });
      const incoming = isEncryptedBackup(raw)
        ? await decryptBackupState(raw, pin)
        : JSON.parse(raw);
      updateProgress({ phase: "apply", value: 0.9 });
      await onRestore({ state: incoming, name: entry.name, verified: true });
      updateProgress({ phase: "done", value: 1 });
    } catch (error) {
      logError(error, "Dropbox restore");
      setProgress(null);
      showAlert(t("تعذّر الاستعادة من Dropbox"), translateError(lang, error));
    } finally {
      await onReleaseBackup?.(path);
      setBusy("");
    }
  };

  const restoreSyncBase = async (entry) => {
    const path = entry?.path || entry?.path_lower || "";
    if (!path || !onRestoreSyncBase) return;
    setBusy(`restore-sync:${path}`);
    setStatus("");
    setProgress({
      value: 0.01,
      label: t("جارٍ تنزيل النسخة…"),
      detail: "",
    });
    try {
      const askPin = requestLockSecret || requestLockPin;
      if (!askPin)
        throw new Error(t("أدخل رمز PIN لفك تشفير النسخة الاحتياطية."));
      const pin = await askPin(
        t("استعادة نسخة المزامنة"),
        t("أدخل رمز PIN الخاص بهذه النسخة لاستعادتها."),
      );
      if (!pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
      await onRestoreSyncBase(path, pin, updateProgress);
      updateProgress({ phase: "done", value: 1 });
      setStatus(t("تمت استعادة نسخة المزامنة (bases)."));
    } catch (error) {
      logError(error, "Dropbox restore sync base");
      setProgress(null);
      showAlert(t("تعذّر استعادة نسخة المزامنة"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const deleteEntry = (entry, { list, setList }) => {
    const path = entryPath(entry);
    if (!path) return;
    const key = `delete:${path}`;
    const lastBackup = list.length <= 1;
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
              if (onDeleteBackup) await onDeleteBackup(path, { force: false });
              else await deleteDropboxBackup(path);
              setList((current) =>
                current.filter((item) => entryPath(item) !== path),
              );
              setStatus(t("تم حذف النسخة من Dropbox."));
            } catch (error) {
              logError(error, "Dropbox delete backup");
              const code = error?.code || "";
              const message =
                code === "active_base"
                  ? t(
                      "هذه النسخة هي نقطة الاستعادة الحالية. أنشئ نسخة بديلة أولًا.",
                    )
                  : code === "leased"
                    ? t("جهاز آخر يستعيد من هذه النسخة الآن. حاول لاحقًا.")
                    : code === "last_base"
                      ? t("لا يمكن حذف آخر نسخة احتياطية.")
                      : translateError(lang, error);
              showAlert(t("تعذّر حذف النسخة"), message);
            } finally {
              setBusy("");
            }
          },
        },
      ],
    );
  };
  const deleteBackup = (entry) =>
    deleteEntry(entry, { list: backups, setList: setBackups });
  const deleteSyncBase = (entry) =>
    deleteEntry(entry, { list: syncBases, setList: setSyncBases });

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
          "اربط حساب Dropbox لرفع نسخة قاعدة البيانات واستعادتها من أي جهاز. المزامنة تحتاج إنترنت ورمز PIN، ولا تعمل قبل ربط الحساب. لا تُحفظ كلمة مرور Dropbox داخل التطبيق.",
        )}
        s={{ marginVertical: 6 }}
      />
      <Row s={{ marginTop: 2, gap: 6, alignItems: "flex-start" }}>
        <Icon name="lock" size={12} color={C.pri} style={{ marginTop: 2 }} />
        <M
          t={t(
            "نسخة قاعدة البيانات تُشفّر بـPIN قبل رفعها إلى Dropbox. احتفظ بالرمز للاستعادة على جهاز آخر.",
          )}
          s={{ flex: 1, fontSize: 10, color: C.pri }}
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
                <View style={{ marginTop: 10, gap: 4 }}>
                  <M t={progress.label} s={{ fontWeight: "700" }} />
                  <View
                    style={{
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: C.bd,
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
                    s={{ fontSize: 10 }}
                  />
                </View>
              ) : null}
              {syncStatus ? (
                <View style={{ marginTop: 6, gap: 2 }}>
                  <M
                    t={t("آخر إصدار: {rev} · تغييرات معلقة: {pending}", {
                      rev: syncStatus.lastRevision || 0,
                      pending: syncStatus.pending || 0,
                    })}
                  />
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
                  {syncStatus.lastBackupAt &&
                  Date.now() - new Date(syncStatus.lastBackupAt).getTime() >
                    7 * 24 * 60 * 60 * 1000 ? (
                    <M
                      t={t(
                        "مرّ أكثر من 7 أيام دون نسخة كاملة. أنشئ نسخة جديدة.",
                      )}
                      s={{ color: C.danger || "#b91c1c", fontWeight: "700" }}
                    />
                  ) : null}
                </View>
              ) : null}
              {syncStatus?.conflictDetails?.length ? (
                <View style={{ marginTop: 8, gap: 8 }}>
                  <M
                    t={t("تعارضات معلقة: {n}", {
                      n: syncStatus.conflictDetails.length,
                    })}
                    s={{ color: C.danger || "#b91c1c", fontWeight: "700" }}
                  />
                  {syncStatus.conflictDetails.map((entry, index) => (
                    <View
                      key={`${entry.entityUuid}:${entry.remote?.opId || index}`}
                      style={{ gap: 4 }}
                    >
                      <M
                        t={t("حقل: {fields}", {
                          fields:
                            (entry.fields || []).join("، ") ||
                            entry.reason ||
                            t("غير محدد"),
                        })}
                      />
                      <ButtonRow>
                        <ActionButton
                          label={t("إبقاء المحلي")}
                          variant="secondary"
                          size="sm"
                          onPress={() => resolveConflict(entry, "local")}
                          disabled={!!busy}
                        />
                        <ActionButton
                          label={t("اعتماد البعيد")}
                          variant="success"
                          size="sm"
                          onPress={() => resolveConflict(entry, "remote")}
                          disabled={!!busy}
                        />
                      </ButtonRow>
                    </View>
                  ))}
                </View>
              ) : null}
              {backups.length ? (
                backups.map((entry) => (
                  <Row
                    key={entry.path_lower || entry.name}
                    s={{ marginTop: 8, gap: 6 }}
                  >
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
                      disabled={busy === `restore:${entryPath(entry)}`}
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
                      onPress={() => deleteBackup(entry)}
                      disabled={!!busy}
                      style={{ flexGrow: 0, minWidth: 72 }}
                    />
                  </Row>
                ))
              ) : (
                <M t={t("لا توجد نسخ في Dropbox بعد.")} s={{ marginTop: 8 }} />
              )}
              <Text
                style={{
                  color: C.tx,
                  fontWeight: "800",
                  fontSize: 13,
                  marginTop: 16,
                }}
              >
                {t("نسخ المزامنة (bases)")}
              </Text>
              <M
                t={t(
                  "هذه هي النسخ التي ينشئها زر «مزامنة الآن» داخل مجلد bases. استعادتها تعيد حالة المزامنة إلى تلك اللحظة.",
                )}
                s={{ marginTop: 4, marginBottom: 6, fontSize: 10 }}
              />
              {syncBases.length ? (
                syncBases.map((entry) => {
                  const path = entry.path || entry.path_lower || "";
                  return (
                    <Row key={path || entry.name} s={{ marginTop: 6, gap: 6 }}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ color: C.tx, fontSize: 12 }}>
                          {entry.name}
                        </Text>
                        <M
                          t={[
                            t("إصدار {rev}", { rev: entry.revision || 0 }),
                            formatDate(entry.modifiedAt),
                            formatBytes(entry.size),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        />
                      </View>
                      <ActionButton
                        label={t("استعادة")}
                        variant="secondary"
                        size="sm"
                        onPress={() => restoreSyncBase(entry)}
                        disabled={!!busy}
                        style={{ flexGrow: 0, minWidth: 92 }}
                      />
                      <ActionButton
                        label={
                          busy === `delete:${path}`
                            ? t("جارٍ…")
                            : t("حذف")
                        }
                        variant="danger"
                        size="sm"
                        onPress={() => deleteSyncBase(entry)}
                        disabled={!!busy}
                        style={{ flexGrow: 0, minWidth: 72 }}
                      />
                    </Row>
                  );
                })
              ) : (
                <M
                  t={t("لم يكتشف التطبيق نسخة مزامنة في bases بعد.")}
                  s={{ marginTop: 6 }}
                />
              )}
              <ActionButton
                label={t("فصل Dropbox")}
                variant="secondary"
                onPress={disconnect}
                disabled={busy === "disconnect"}
                style={{ marginTop: 8 }}
              />
            </>
          ) : (
            <>
              <ActionButton
                label={t("ربط Dropbox")}
                variant="primary"
                onPress={connect}
                disabled={busy === "connect"}
                style={{ marginTop: 8 }}
              />
              {desktop && (
                <ActionButton
                  label={t("إكمال الربط يدويًا")}
                  variant="secondary"
                  onPress={() => setManualOpen((value) => !value)}
                  disabled={!!busy}
                  style={{ marginTop: 6 }}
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
                    style={{ marginTop: 6 }}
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
