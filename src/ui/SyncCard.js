import React, { useEffect, useRef, useState } from "react";
import { Platform, Share, View } from "react-native";
import * as Crypto from "expo-crypto";
import { showAlert } from "./dialogs";
import { Btn, Card, In, M, Row } from "./components";
import { C, G, Text } from "./theme";
import { translateError } from "../i18n";
import { buildPairingSettingsPackage } from "../pairing-core";
import {
  buildPairingString,
  buildSyncSnapshot,
  openSyncSnapshot,
  parsePairingString,
  sealSyncSnapshot,
} from "../sync-core";

const randomCode = () => {
  const bytes = Crypto.getRandomBytes(4);
  const value =
    (((bytes[0] << 24) >>> 0) +
      (bytes[1] << 16) +
      (bytes[2] << 8) +
      bytes[3]) >>>
    0;
  return String(value % 1000000).padStart(6, "0");
};

export const SyncCard = ({ state, onRestore, t, lang }) => {
  const desktop = globalThis.daftarDesktop;
  const canHost = Boolean(desktop?.syncStart);
  const [server, setServer] = useState(null);
  const [pairing, setPairing] = useState("");
  const [pairingInput, setPairingInput] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState("");
  const [includeTelegram, setIncludeTelegram] = useState(true);
  const [includeToken, setIncludeToken] = useState(false);
  const keyRef = useRef(null);
  const serverRef = useRef(null);

  useEffect(() => {
    serverRef.current = server;
  }, [server]);

  useEffect(
    () => () => {
      if (serverRef.current && globalThis.daftarDesktop?.syncStop)
        globalThis.daftarDesktop.syncStop().catch(() => {});
    },
    [],
  );

  const buildEnvelope = (key) => {
    const telegram = includeTelegram
      ? buildPairingSettingsPackage(state?.settings, {
          includeToken,
          deviceName: "دفتر الديون — سطح المكتب",
        })
      : null;
    return sealSyncSnapshot(
      buildSyncSnapshot(state, { telegram }),
      key,
      Crypto.getRandomBytes(24),
    );
  };

  useEffect(() => {
    if (!server || !keyRef.current || !desktop?.syncUpdate) return;
    const timer = setTimeout(() => {
      try {
        desktop.syncUpdate({ envelope: buildEnvelope(keyRef.current) }).catch(() => {});
      } catch (error) {
        setStatus(translateError(lang, error));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [state, server, desktop, lang, includeTelegram, includeToken]);

  const start = async () => {
    setBusy("start");
    setStatus("");
    try {
      const key = Crypto.getRandomBytes(32);
      const code = randomCode();
      const envelope = buildEnvelope(key);
      const info = await desktop.syncStart({
        code,
        envelope,
        deviceName: "دفتر الديون — سطح المكتب",
      });
      keyRef.current = key;
      const codeText = buildPairingString({
        host: info.host,
        port: info.port,
        code: info.code,
        key,
      });
      setPairing(codeText);
      setServer({ ...info, pairing: codeText });
      setStatus(t("المزامنة جاهزة على الشبكة المحلية."));
    } catch (error) {
      showAlert(t("تعذّر بدء المزامنة"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const stop = async () => {
    setBusy("stop");
    try {
      await desktop.syncStop();
    } catch (error) {
      showAlert(t("تعذّر إيقاف المزامنة"), translateError(lang, error));
    } finally {
      keyRef.current = null;
      setServer(null);
      setPairing("");
      setStatus(t("تم إيقاف استقبال المزامنة."));
      setBusy("");
    }
  };

  const copyPairing = async () => {
    try {
      if (globalThis.navigator?.clipboard?.writeText) {
        await globalThis.navigator.clipboard.writeText(pairing);
        setStatus(t("تم نسخ رمز الاقتران."));
        return;
      }
    } catch (error) {
      // Fall back to sharing when the clipboard is unavailable or denied.
    }
    try {
      await Share.share({ message: pairing });
      setStatus(t("تم فتح مشاركة رمز الاقتران."));
    } catch (error) {
      showAlert(t("تعذّر نسخ رمز الاقتران"), translateError(lang, error));
    }
  };

  const testConnection = async () => {
    setBusy("test");
    setStatus("");
    try {
      const info = parsePairingString(pairingInput);
      const response = await fetch(
        `http://${info.host}:${info.port}/sync/info`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("تعذّر الاتصال بالجهاز.");
      const payload = await response.json();
      setStatus(
        t("الجهاز متاح: {name} · لقطة {id}", {
          name: payload.name || t("جهاز"),
          id: String(payload.snapshotId || "").slice(0, 8) || "—",
        }),
      );
    } catch (error) {
      showAlert(t("تعذّر اختبار الاتصال"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const pull = async () => {
    setBusy("pull");
    setStatus("");
    try {
      if (!onRestore) throw new Error("المزامنة غير متاحة الآن.");
      const info = parsePairingString(pairingInput);
      const response = await fetch(
        `http://${info.host}:${info.port}/sync/snapshot?code=${encodeURIComponent(
          info.code,
        )}`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("تعذّر جلب لقطة المزامنة.");
      const envelope = await response.json();
      const snapshot = openSyncSnapshot(envelope, info.key);
      const restored = await onRestore({
        state: snapshot.state,
        telegram: snapshot.telegram || null,
        name: `${t("مزامنة محلية")} · ${snapshot.snapshotId.slice(0, 8)}`,
      });
      if (restored) setStatus(t("تمت مزامنة البيانات من الجهاز الآخر."));
    } catch (error) {
      showAlert(t("تعذّرت المزامنة"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  return (
    <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>
        {t("مزامنة جهازين على الشبكة المحلية")}
      </Text>
      <M
        t={t(
          "الجهاز الذي يملك البيانات يستقبل الآخر عبر Wi-Fi مباشرة. لا يحتاج إنترنت ولا حسابًا سحابيًا. تُنقل لقطة مشفرة، ثم يستبدل الجهاز المستقبل بياناته بعد نسخة أمان.",
        )}
        s={{ marginVertical: 6 }}
      />

      {canHost ? (
        <View>
          <Row s={{ gap: 8, marginTop: 6 }}>
            <Btn
              t={
                includeTelegram
                  ? t("إعدادات تيليجرام: مشمولة")
                  : t("إعدادات تيليجرام: مستبعدة")
              }
              c={includeTelegram ? C.pri : C.mut}
              on={() => setIncludeTelegram((value) => !value)}
              s={{ flex: 1 }}
            />
            <Btn
              t={
                includeToken
                  ? t("التوكن: مشمول")
                  : t("التوكن: مستبعد")
              }
              c={includeToken && includeTelegram ? C.pri : C.mut}
              on={() => includeTelegram && setIncludeToken((value) => !value)}
              s={{ flex: 1, opacity: includeTelegram ? 1 : 0.5 }}
            />
          </Row>
          <M
            t={t(
              "التوكن مستبعد افتراضيًا. عند تضمينه سينتقل إلى الجهاز الآخر داخل اللقطة المشفرة.",
            )}
            s={{ fontSize: 10, color: C.mut, marginBottom: 4 }}
          />
          {!server ? (
            <Btn
              t={busy === "start" ? t("جارٍ…") : t("بدء استقبال جهاز آخر")}
              c={G}
              on={start}
              s={{ marginTop: 4 }}
            />
          ) : (
            <View>
              <M
                t={t("العنوان: {host}:{port} · الرمز: {code}", {
                  host: server.host,
                  port: server.port,
                  code: server.code,
                })}
                s={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
              />
              <M
                t={t("رمز الاقتران (انسخه إلى الجهاز الآخر):")}
                s={{ marginTop: 8, fontSize: 11 }}
              />
              <M
                t={t("رمز الاقتران يحتوي مفتاح التشفير؛ لا تشاركه إلا مع جهازك.")}
                s={{ fontSize: 10, color: C.mut }}
              />
              <Text
                selectable
                style={{
                  fontSize: 10,
                  color: C.tx,
                  backgroundColor: C.bg,
                  borderWidth: 1,
                  borderColor: C.bd,
                  borderRadius: 8,
                  padding: 8,
                  marginTop: 4,
                }}
              >
                {pairing}
              </Text>
              <Row s={{ gap: 8, marginTop: 8 }}>
                <Btn
                  t={t("نسخ رمز الاقتران")}
                  c={C.pri}
                  on={copyPairing}
                  s={{ flex: 1 }}
                />
                <Btn
                  t={busy === "stop" ? t("جارٍ…") : t("إيقاف")}
                  c={C.mut}
                  on={stop}
                  s={{ flex: 1 }}
                />
              </Row>
            </View>
          )}
        </View>
      ) : null}

      {!canHost ? (
        <View>
          <M
            t={t("الصق رمز الاقتران من الجهاز الذي يملك البيانات:")}
            s={{ marginTop: 4, fontSize: 11 }}
          />
          <In
            placeholder={t("رمز الاقتران")}
            value={pairingInput}
            onChangeText={setPairingInput}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Row s={{ gap: 8 }}>
            <Btn
              t={busy === "test" ? t("جارٍ…") : t("اختبار الاتصال")}
              c={C.mut}
              on={testConnection}
              s={{ flex: 1 }}
            />
            <Btn
              t={busy === "pull" ? t("جارٍ…") : t("سحب البيانات")}
              c={C.pri}
              on={pull}
              s={{ flex: 1 }}
            />
          </Row>
        </View>
      ) : null}

      {Platform.OS === "web" && !canHost && (
        <M
          t={t(
            "إذا كان التطبيق مفتوحًا عبر HTTPS فقد يمنع المتصفح الاتصال بعنوان HTTP محلي. استخدم نسخة سطح المكتب أو Android.",
          )}
          s={{ fontSize: 10, marginTop: 8, color: C.mut }}
        />
      )}
      {!!status && (
        <M t={status} s={{ marginTop: 8, color: G, fontWeight: "700" }} />
      )}
      {canHost && (
        <M
          t={t(
            "يجب أن يكون الجهازان على نفس شبكة Wi-Fi. إذا كان الراوتر يعزل الأجهزة، استخدم نقطة اتصال من أحد الهاتفين.",
          )}
          s={{ fontSize: 10, marginTop: 8, color: C.mut }}
        />
      )}
      <M
        t={t("لا تُنقل إعدادات القفل أو توكن تيليجرام أو إعدادات الإضافات.")}
        s={{ fontSize: 10, marginTop: 4, color: C.mut }}
      />
    </Card>
  );
};
