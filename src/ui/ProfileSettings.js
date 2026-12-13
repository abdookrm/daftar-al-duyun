import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, In, M, Row } from "./components";
import { C, G, R, Text } from "./theme";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n";
import { TelegramAccountCard } from "./TelegramAccountCard";
import {
  beginDropboxAuth,
  completeDropboxAuth,
  disconnectDropbox,
  dropboxEnvAppKey,
  getDropboxAppKey,
  readDropboxSession,
  subscribeDropboxSession,
} from "../dropbox";

const DropboxLinkCard = ({ t, lang }) => {
  const [appKey, setAppKey] = useState(dropboxEnvAppKey);
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const desktop = Boolean(globalThis.daftarDesktop?.isDesktop);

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
      unsubscribe?.();
    };
  }, []);

  const connect = async () => {
    setBusy("connect");
    setStatus("");
    try {
      await beginDropboxAuth();
      setStatus(t("أكمل تسجيل الدخول في المتصفح ثم عد إلى التطبيق."));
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

  const disconnect = async () => {
    setBusy("disconnect");
    setStatus("");
    try {
      await disconnectDropbox();
      setSession(null);
      setStatus(t("تم فصل Dropbox."));
    } catch (error) {
      showAlert(t("تعذّر فصل Dropbox"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const account = session?.account || {};
  const linked = Boolean(session?.refreshToken);

  return (
    <Card>
      <Row s={{ alignItems: "center" }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("حساب Dropbox")}
          </Text>
          <M
            t={t(
              "اربط حساب Dropbox مرة واحدة. الربط هنا لا يبدأ المزامنة؛ يمكنك تشغيلها لاحقًا من قسم النسخ والمزامنة.",
            )}
            s={{ marginTop: 4, fontSize: 11 }}
          />
        </View>
        <Text style={{ color: linked ? G : C.mut, fontWeight: "700" }}>
          {linked ? t("مرتبط") : t("غير مرتبط")}
        </Text>
      </Row>
      {!appKey ? (
        <M
          t={t(
            "خدمة Dropbox غير مهيأة في هذا الإصدار. حدّث التطبيق ثم حاول مرة أخرى.",
          )}
          s={{ marginTop: 8 }}
        />
      ) : linked ? (
        <View style={{ marginTop: 10 }}>
          <M
            t={t("متصل: {name}", {
              name: account.name || account.email || "Dropbox",
            })}
            s={{ color: G, fontWeight: "700" }}
          />
          <ButtonRow style={{ marginTop: 8 }}>
            <ActionButton
              label={busy === "disconnect" ? t("جارٍ…") : t("إلغاء ربط Dropbox")}
              variant="secondary"
              onPress={disconnect}
              disabled={!!busy}
            />
          </ButtonRow>
        </View>
      ) : (
        <>
          <ButtonRow style={{ marginTop: 10 }}>
            <ActionButton
              label={busy === "connect" ? t("جارٍ…") : t("ربط Dropbox")}
              variant="primary"
              onPress={connect}
              disabled={!!busy}
            />
          </ButtonRow>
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
      {!!status && (
        <M
          t={status}
          s={{
            marginTop: 8,
            color: /تعذّر|لم يكتمل|فشل/.test(status) ? R : G,
            fontWeight: "700",
          }}
        />
      )}
    </Card>
  );
};

export const ProfileSettings = ({ state, onSaveCloud, t, lang }) => (
  <>
    <M
      t={t(
        "هذه الروابط تخص هويتك وحساباتك فقط. ربط الحساب لا يشغّل النسخ أو المزامنة تلقائيًا.",
      )}
      s={{ marginBottom: 10 }}
    />
    <TelegramAccountCard
      state={state}
      onSaveCloud={onSaveCloud}
      t={t}
      lang={lang}
    />
    <DropboxLinkCard t={t} lang={lang} />
  </>
);
