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
import {
  clearSyncPairing,
  readSyncPairing,
  saveSyncPairing,
} from "../sync-pairing";

const DEFAULT_SYNC_PORT = 47821;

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

const localServerUrl = (server) => `http://127.0.0.1:${server.port}`;

export const SyncCard = ({ state, onRestore, t, lang }) => {
  const desktop = globalThis.daftarDesktop;
  const canHost = Boolean(desktop?.syncStart);
  const [server, setServer] = useState(null);
  const [pairing, setPairing] = useState("");
  const [pairingInput, setPairingInput] = useState("");
  const [savedPairing, setSavedPairing] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState("");
  const [includeTelegram, setIncludeTelegram] = useState(true);
  const [includeToken, setIncludeToken] = useState(false);
  const keyRef = useRef(null);
  const serverRef = useRef(null);

  useEffect(() => {
    serverRef.current = server;
  }, [server]);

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

  const rememberHost = async (info, key, previous) => {
    const pairingText = buildPairingString({
      host: info.host,
      port: info.port,
      code: info.code,
      key,
    });
    setPairing(pairingText);
    setServer({ ...info, pairing: pairingText });
    keyRef.current = key;
    const saved = await saveSyncPairing({
      v: 1,
      role: "host",
      pairing: pairingText,
      host: info.host,
      port: info.port,
      code: info.code,
      deviceName: "دفتر الديون — سطح المكتب",
      pairedAt: previous?.pairedAt || Date.now(),
    });
    setSavedPairing(saved);
    setStatus(t("المزامنة جاهزة ومحفوظة على الشبكة المحلية."));
    return pairingText;
  };

  const startHost = async (previous = null) => {
    if (!desktop?.syncStart || busy) return;
    setBusy("start");
    setStatus("");
    let key = null;
    let code = randomCode();
    let port = DEFAULT_SYNC_PORT;
    if (previous?.role === "host" && previous.pairing) {
      try {
        const info = parsePairingString(previous.pairing);
        key = info.key;
        code = info.code;
        port = previous.port || info.port || DEFAULT_SYNC_PORT;
      } catch (error) {
        key = null;
      }
    }
    if (!key) {
      key = Crypto.getRandomBytes(32);
      code = randomCode();
      port = DEFAULT_SYNC_PORT;
    }
    try {
      let info;
      try {
        info = await desktop.syncStart({
          code,
          envelope: buildEnvelope(key),
          deviceName: "دفتر الديون — سطح المكتب",
          port,
        });
      } catch {
        info = await desktop.syncStart({
          code,
          envelope: buildEnvelope(key),
          deviceName: "دفتر الديون — سطح المكتب",
          port: 0,
        });
      }
      await rememberHost(info, key, previous);
    } catch (error) {
      showAlert(t("تعذّر بدء المزامنة"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  useEffect(() => {
    let alive = true;
    readSyncPairing()
      .then((saved) => {
        if (!alive || !saved) return;
        setSavedPairing(saved);
        setPairingInput(saved.pairing);
        if (saved.role === "host" && canHost) startHost(saved);
        else if (saved.role === "guest")
          setStatus(
            t("بيانات الاقتران محفوظة. يمكنك اختبار الاتصال أو تبادل النسخ."),
          );
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (serverRef.current && globalThis.daftarDesktop?.syncStop)
        globalThis.daftarDesktop.syncStop().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!server || !keyRef.current || !desktop?.syncUpdate) return;
    const timer = setTimeout(() => {
      try {
        desktop
          .syncUpdate({ envelope: buildEnvelope(keyRef.current) })
          .catch(() => {});
      } catch (error) {
        setStatus(translateError(lang, error));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [state, server, desktop, lang, includeTelegram, includeToken]);

  const stop = async () => {
    if (busy) return;
    setBusy("stop");
    try {
      await desktop.syncStop();
    } catch (error) {
      showAlert(t("تعذّر إيقاف المزامنة"), translateError(lang, error));
    } finally {
      keyRef.current = null;
      setServer(null);
      setPairing("");
      setStatus(t("تم إيقاف الاستقبال. بيانات الاقتران محفوظة."));
      setBusy("");
    }
  };

  const unpair = async () => {
    if (busy) return;
    setBusy("unpair");
    try {
      if (server && desktop?.syncStop) await desktop.syncStop();
      await clearSyncPairing();
    } catch (error) {
      showAlert(t("تعذّر فك الربط"), translateError(lang, error));
    } finally {
      keyRef.current = null;
      setServer(null);
      setPairing("");
      setPairingInput("");
      setSavedPairing(null);
      setStatus(t("تم فك الربط وحذف بيانات الاتصال المحفوظة."));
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
    } catch (error) {}
    try {
      await Share.share({ message: pairing });
      setStatus(t("تم فتح مشاركة رمز الاقتران."));
    } catch (error) {
      showAlert(t("تعذّر نسخ رمز الاقتران"), translateError(lang, error));
    }
  };

  const guestInfo = () => {
    const text = String(pairingInput || savedPairing?.pairing || "").trim();
    if (!text) throw new Error("ألصق رمز الاقتران أولًا.");
    return parsePairingString(text);
  };

  const rememberGuest = async (info) => {
    const saved = await saveSyncPairing({
      v: 1,
      role: "guest",
      pairing: String(pairingInput || savedPairing?.pairing || "").trim(),
      host: info.host,
      port: info.port,
      code: info.code,
      deviceName: "",
      pairedAt: savedPairing?.pairedAt || Date.now(),
    });
    setSavedPairing(saved);
  };

  const testConnection = async () => {
    if (busy) return;
    setBusy("test");
    setStatus("");
    try {
      const info = guestInfo();
      const response = await fetch(
        `http://${info.host}:${info.port}/sync/info?code=${encodeURIComponent(info.code)}`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("تعذّر الاتصال بالجهاز.");
      const payload = await response.json();
      await rememberGuest(info);
      setStatus(
        t("الجهاز متاح ومحفوظ: {name} · لقطة {id}", {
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
    if (busy) return;
    setBusy("pull");
    setStatus("");
    try {
      if (!onRestore) throw new Error("المزامنة غير متاحة الآن.");
      const info = guestInfo();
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
      if (restored) {
        await rememberGuest(info);
        setStatus(t("تم استقبال نسخة الجهاز الآخر."));
      }
    } catch (error) {
      showAlert(t("تعذّرت المزامنة"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const send = async () => {
    if (busy) return;
    setBusy("send");
    setStatus("");
    try {
      const info = guestInfo();
      const response = await fetch(
        `http://${info.host}:${info.port}/sync/push?code=${encodeURIComponent(
          info.code,
        )}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(buildEnvelope(info.key)),
          cache: "no-store",
        },
      );
      if (!response.ok) throw new Error("تعذّر إرسال النسخة إلى الجهاز الآخر.");
      await rememberGuest(info);
      setStatus(
        t(
          "أُرسلت نسختك إلى الجهاز الآخر. افتح الجهاز المضيف واضغط «استقبال نسخة الجهاز».",
        ),
      );
    } catch (error) {
      showAlert(t("تعذّر إرسال النسخة"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const receiveIncoming = async () => {
    if (!server || busy) return;
    setBusy("receive");
    setStatus("");
    try {
      if (!onRestore) throw new Error("المزامنة غير متاحة الآن.");
      if (!keyRef.current) throw new Error("مفتاح المزامنة غير متاح.");
      const base = localServerUrl(server);
      const query = `code=${encodeURIComponent(server.code)}`;
      const response = await fetch(`${base}/sync/incoming?${query}`, {
        cache: "no-store",
      });
      if (response.status === 404) {
        setStatus(t("لا توجد نسخة جديدة من الجهاز الآخر."));
        return;
      }
      if (!response.ok) throw new Error("تعذّر جلب نسخة الجهاز الآخر.");
      const envelope = await response.json();
      const snapshot = openSyncSnapshot(envelope, keyRef.current);
      const restored = await onRestore({
        state: snapshot.state,
        telegram: snapshot.telegram || null,
        name: `${t("استقبال محلي")} · ${snapshot.snapshotId.slice(0, 8)}`,
      });
      if (restored) {
        await fetch(`${base}/sync/incoming/clear?${query}`, {
          method: "POST",
          cache: "no-store",
        }).catch(() => {});
        setStatus(t("تم استقبال نسخة الجهاز الآخر وتطبيقها."));
      }
    } catch (error) {
      showAlert(t("تعذّر استقبال النسخة"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const hostSaved = savedPairing?.role === "host";
  const guestSaved = savedPairing?.role === "guest";

  return (
    <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>
        {t("مزامنة جهازين على الشبكة المحلية")}
      </Text>
      <M
        t={t(
          "اربط الجهازين مرة واحدة، ثم يمكن لكل جهاز إرسال نسخته أو استقبال نسخة الجهاز الآخر عبر Wi-Fi. تُنقل لقطة مشفرة، ويُحفظ الاقتران لفك الربط لاحقًا.",
        )}
        s={{ marginVertical: 6 }}
      />

      {savedPairing && (
        <View
          style={{
            backgroundColor: C.soft,
            borderRadius: 10,
            padding: 10,
            marginBottom: 8,
          }}
        >
          <Row>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontWeight: "700", color: C.tx, fontSize: 12 }}>
                {t("الاقتران محفوظ")}
              </Text>
              <M
                t={t("{host}:{port} · {role}", {
                  host: savedPairing.host,
                  port: savedPairing.port,
                  role: hostSaved ? t("جهاز مضيف") : t("جهاز ضيف"),
                })}
                s={{ fontSize: 10 }}
              />
            </View>
            <Btn
              t={busy === "unpair" ? t("جارٍ…") : t("فك الربط")}
              c={C.mut}
              on={unpair}
              disabled={!!busy}
              s={{ marginHorizontal: 4, maxWidth: 160 }}
            />
          </Row>
        </View>
      )}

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
              disabled={!!busy}
              s={{ flex: 1 }}
            />
            <Btn
              t={includeToken ? t("التوكن: مشمول") : t("التوكن: مستبعد")}
              c={includeToken && includeTelegram ? C.pri : C.mut}
              on={() => includeTelegram && setIncludeToken((value) => !value)}
              disabled={!!busy}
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
              t={
                busy === "start"
                  ? t("جارٍ…")
                  : hostSaved
                    ? t("إعادة تشغيل الاستقبال")
                    : t("بدء استقبال جهاز آخر")
              }
              c={G}
              on={() => startHost(hostSaved ? savedPairing : null)}
              disabled={!!busy}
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
                  t={busy === "stop" ? t("جارٍ…") : t("إيقاف مؤقت")}
                  c={C.mut}
                  on={stop}
                  disabled={!!busy}
                  s={{ flex: 1 }}
                />
              </Row>
              <Btn
                t={
                  busy === "receive"
                    ? t("جارٍ…")
                    : t("استقبال نسخة الجهاز")
                }
                c={G}
                on={receiveIncoming}
                disabled={!!busy}
                s={{ marginTop: 8 }}
              />
              <M
                t={t(
                  "الجهاز الآخر يرسل نسخته بزر «إرسال نسختي»، ثم تستقبلها هنا. ويستطيع الجهاز الآخر سحب نسختك في أي وقت.",
                )}
                s={{ fontSize: 10, marginTop: 4, color: C.mut }}
              />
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
            onChangeText={(value) => {
              setPairingInput(value);
              setStatus("");
            }}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />
          <Row s={{ gap: 8, flexWrap: "wrap" }}>
            <Btn
              t={busy === "test" ? t("جارٍ…") : t("اختبار الاتصال")}
              c={C.mut}
              on={testConnection}
              disabled={!!busy}
              s={{ flex: 1, minWidth: 130 }}
            />
            <Btn
              t={busy === "pull" ? t("جارٍ…") : t("استقبال نسخة الجهاز")}
              c={C.pri}
              on={pull}
              disabled={!!busy}
              s={{ flex: 1, minWidth: 150 }}
            />
          </Row>
          <Btn
            t={busy === "send" ? t("جارٍ…") : t("إرسال نسختي")}
            c={G}
            on={send}
            disabled={!!busy}
            s={{ marginTop: 8 }}
          />
          {guestSaved && (
            <M
              t={t("يمكنك الآن إرسال نسختك أو استقبال نسخة الجهاز في أي وقت.")}
              s={{ fontSize: 10, marginTop: 6, color: C.mut }}
            />
          )}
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
        t={t(
          "لا تُنقل إعدادات القفل أو الإضافات. إعدادات تيليجرام اختيارية، والتوكن لا يُنقل إلا باختيار صريح.",
        )}
        s={{ fontSize: 10, marginTop: 4, color: C.mut }}
      />
    </Card>
  );
};
