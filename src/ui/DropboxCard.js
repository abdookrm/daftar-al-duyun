import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { Btn, Card, In, M, Row } from "./components";
import { C, G, Text } from "./theme";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n";
import {
  beginDropboxAuth,
  disconnectDropbox,
  downloadDropboxBackup,
  dropboxEnvAppKey,
  dropboxRedirectUri,
  getDropboxAppKey,
  listDropboxBackups,
  readDropboxSession,
  setDropboxAppKey,
  subscribeDropboxSession,
  uploadDropboxBackup,
} from "../dropbox";

const formatDate = (value) => {
  const date = new Date(value || "");
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "";
};

export const DropboxCard = ({ state, onRestore, t, lang }) => {
  const [appKey, setAppKey] = useState(dropboxEnvAppKey);
  const [keyDraft, setKeyDraft] = useState("");
  const [session, setSession] = useState(null);
  const [backups, setBackups] = useState([]);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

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

  const saveKey = async () => {
    const key = String(keyDraft || "").trim();
    if (!key) {
      setStatus(t("أدخل App Key أولًا."));
      return;
    }
    setBusy("key");
    try {
      await setDropboxAppKey(key);
      setAppKey(key);
      setKeyDraft("");
      setStatus(t("تم حفظ مفتاح Dropbox على هذا الجهاز."));
    } catch (error) {
      showAlert(t("تعذّر حفظ مفتاح Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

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

  const redirectUri = appKey ? dropboxRedirectUri() : "";

  return (
    <Card>
      <Text style={{ fontWeight: "700" }}>{t("Dropbox")}</Text>
      <M
        t={t(
          "اربط حساب Dropbox لرفع نسخة قاعدة البيانات واستعادتها من أي جهاز. لا يُحفظ كلمة مرور Dropbox داخل التطبيق.",
        )}
        s={{ marginVertical: 6 }}
      />
      {!appKey ? (
        <>
          <M
            t={t("أضف مفتاح التطبيق في ملف .env ثم أعد بناء التطبيق:")}
            s={{ marginTop: 4 }}
          />
          <Text selectable style={{ color: C.tx, marginTop: 4 }}>
            EXPO_PUBLIC_DROPBOX_APP_KEY
          </Text>
          <M
            t={t("أو الصق App Key هنا لحفظه على هذا الجهاز فقط:")}
            s={{ marginTop: 8 }}
          />
          <In
            value={keyDraft}
            onChangeText={setKeyDraft}
            placeholder="Dropbox App Key"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Btn
            t={t("حفظ المفتاح")}
            on={saveKey}
            disabled={busy === "key"}
          />
          <M
            t={t("المفتاح عام وليس سرًا. لا تضع App Secret داخل التطبيق.")}
            s={{ marginTop: 6 }}
          />
        </>
      ) : (
        <>
          <M
            t={t("Redirect URI الذي يجب تسجيله في Dropbox:")}
            s={{ marginTop: 4 }}
          />
          <Text selectable style={{ color: C.tx, marginTop: 4 }}>
            {redirectUri}
          </Text>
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
              <Row s={{ gap: 6, marginTop: 8 }}>
                <Btn
                  t={t("رفع نسخة إلى Dropbox")}
                  on={upload}
                  disabled={busy === "upload"}
                  s={{ flex: 1 }}
                />
                <Btn
                  t={t("تحديث القائمة")}
                  c={C.mut}
                  on={loadBackups}
                  disabled={busy === "list"}
                  s={{ flex: 1 }}
                />
              </Row>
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
                    <Btn
                      t={t("استعادة")}
                      c={G}
                      on={() => restore(entry)}
                      disabled={busy === `restore:${entry.path_lower || entry.name}`}
                    />
                  </Row>
                ))
              ) : (
                <M
                  t={t("لا توجد نسخ في Dropbox بعد.")}
                  s={{ marginTop: 8 }}
                />
              )}
              <Btn
                t={t("فصل Dropbox")}
                c={C.mut}
                on={disconnect}
                disabled={busy === "disconnect"}
                s={{ marginTop: 8 }}
              />
            </>
          ) : (
            <Btn
              t={t("ربط Dropbox")}
              on={connect}
              disabled={busy === "connect"}
              s={{ marginTop: 8 }}
            />
          )}
        </>
      )}
      {status ? <M t={status} s={{ marginTop: 8 }} /> : null}
    </Card>
  );
};
