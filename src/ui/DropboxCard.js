import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, In, M, Row } from "./components";
import { C, Text } from "./theme";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n";
import {
  beginDropboxAuth,
  completeDropboxAuth,
  disconnectDropbox,
  downloadDropboxBackup,
  dropboxEnvAppKey,
  getDropboxAppKey,
  listDropboxBackups,
  readDropboxSession,
  subscribeDropboxSession,
  uploadDropboxBackup,
} from "../dropbox";

const formatDate = (value) => {
  const date = new Date(value || "");
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "";
};

export const DropboxCard = ({ state, onRestore, t, lang }) => {
  const [appKey, setAppKey] = useState(dropboxEnvAppKey);
  const [session, setSession] = useState(null);
  const [backups, setBackups] = useState([]);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const desktop = Boolean(globalThis.daftarDesktop?.isDesktop);

  const loadBackups = async () => {
    setBusy("list");
    try {
      setBackups(await listDropboxBackups());
      setStatus(t("تم تحديث قائمة نسخ Dropbox."));
    } catch (error) {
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
    listDropboxBackups()
      .then(setBackups)
      .catch(() => {});
  }, [session]);

  const connect = async () => {
    setBusy("connect");
    setStatus("");
    try {
      await beginDropboxAuth();
    } catch (error) {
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
      showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const upload = async () => {
    setBusy("upload");
    setStatus("");
    try {
      await uploadDropboxBackup(state);
      setStatus(t("تم رفع النسخة إلى Dropbox."));
      await loadBackups();
    } catch (error) {
      showAlert(t("تعذّر النسخ إلى Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const restore = async (entry) => {
    setBusy(`restore:${entry.path_lower || entry.name}`);
    setStatus("");
    try {
      const raw = await downloadDropboxBackup(
        entry.path_lower || entry.path_display,
      );
      const incoming = JSON.parse(raw);
      await onRestore({ state: incoming, name: entry.name });
    } catch (error) {
      showAlert(t("تعذّر الاستعادة من Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const disconnect = async () => {
    setBusy("disconnect");
    try {
      await disconnectDropbox();
      setSession(null);
      setBackups([]);
      setStatus(t("تم فصل Dropbox."));
    } catch (error) {
      showAlert(t("تعذّر فصل Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  return (
    <Card>
      <M
        t={t(
          "اربط حساب Dropbox لرفع نسخة قاعدة البيانات واستعادتها من أي جهاز. لا يُحفظ كلمة مرور Dropbox داخل التطبيق.",
        )}
        s={{ marginVertical: 6 }}
      />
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
                  label={t("رفع نسخة إلى Dropbox")}
                  variant="primary"
                  onPress={upload}
                  disabled={busy === "upload"}
                />
                <ActionButton
                  label={t("تحديث القائمة")}
                  variant="secondary"
                  onPress={loadBackups}
                  disabled={busy === "list"}
                />
              </ButtonRow>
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
                      <M t={formatDate(entry.server_modified)} />
                    </View>
                    <ActionButton
                      label={t("استعادة")}
                      variant="success"
                      size="sm"
                      onPress={() => restore(entry)}
                      disabled={busy === `restore:${entry.path_lower || entry.name}`}
                      style={{ flexGrow: 0, minWidth: 92 }}
                    />
                  </Row>
                ))
              ) : (
                <M
                  t={t("لا توجد نسخ في Dropbox بعد.")}
                  s={{ marginTop: 8 }}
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
