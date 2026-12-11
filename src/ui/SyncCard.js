import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import * as Crypto from "expo-crypto";
import { showAlert } from "./dialogs";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, In, M, Row } from "./components";
import { Segmented } from "./Segmented";
import { CopyCode } from "./CopyCode";
import { QrCode } from "./QrCode";
import { QrScanner } from "./QrScanner";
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
import { canHostSync, startSyncHost } from "../sync-host";
import { SYNC_DEFAULT_PORT } from "../cloud-config";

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
  const canHost = canHostSync();
  const [server, setServer] = useState(null);
  const [pairing, setPairing] = useState("");
  const [pairingInput, setPairingInput] = useState("");
  const [savedPairing, setSavedPairing] = useState(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState("");
  const [includeTelegram, setIncludeTelegram] = useState(true);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [tab, setTab] = useState(canHost ? "host" : "guest");
  const keyRef = useRef(null);
  const serverRef = useRef(null);

  useEffect(() => {
    serverRef.current = server;
  }, [server]);

  const buildEnvelope = (key) => {
    const telegram = includeTelegram
      ? buildPairingSettingsPackage(state?.settings, {
          deviceName: "دفتر الديون",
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
      deviceName: "دفتر الديون",
      pairedAt: previous?.pairedAt || Date.now(),
    });
    setSavedPairing(saved);
    setTab("host");
    setStatus(t("المزامنة جاهزة ومحفوظة على الشبكة المحلية."));
    return pairingText;
  };

  const startHost = async (previous = null) => {
    if (!canHost || busy) return;
    setBusy("start");
    setStatus("");
    let key = null;
    let code = randomCode();
    let port = SYNC_DEFAULT_PORT;
    if (previous?.role === "host" && previous.pairing) {
      try {
        const info = parsePairingString(previous.pairing);
        key = info.key;
        code = info.code;
        port = previous.port || info.port || SYNC_DEFAULT_PORT;
      } catch (error) {
        key = null;
      }
    }
    if (!key) {
      key = Crypto.getRandomBytes(32);
      code = randomCode();
      port = SYNC_DEFAULT_PORT;
    }
    try {
      const info = await startSyncHost({
        code,
        envelope: buildEnvelope(key),
        deviceName: "دفتر الديون",
        port,
      });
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
      Promise.resolve(serverRef.current?.stop?.()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!server || !keyRef.current) return;
    const timer = setTimeout(() => {
      try {
        Promise.resolve(
          server.update?.({ envelope: buildEnvelope(keyRef.current) }),
        ).catch(() => {});
      } catch (error) {
        setStatus(translateError(lang, error));
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [state, server, lang, includeTelegram]);

  useEffect(() => {
    if (savedPairing?.role === "host" || savedPairing?.role === "guest")
      setTab(savedPairing.role);
  }, [savedPairing?.role]);

  const stop = async () => {
    if (busy) return;
    setBusy("stop");
    try {
      await server?.stop?.();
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
      if (server?.stop) await server.stop();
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
    setTab("guest");
  };

  const useScannedPairing = (value) => {
    setScannerOpen(false);
    const text = String(value || "").trim();
    try {
      const info = parsePairingString(text);
      showAlert(
        t("تأكيد الاقتران المحلي"),
        t(
          "هل توافق على الاقتران بالجهاز {host}:{port}؟ سيُستخدم رمز الاقتران لمزامنة نسخة مشفرة فقط.",
          { host: info.host, port: info.port },
        ),
        [
          { text: t("رفض"), style: "cancel" },
          {
            text: t("موافقة"),
            onPress: () => {
              setPairingInput(text);
              setStatus(
                t("تم مسح رمز الاقتران. اضغط «اختبار الاتصال» للمتابعة."),
              );
            },
          },
        ],
      );
    } catch (error) {
      showAlert(t("رمز اقتران غير صالح"), translateError(lang, error));
    }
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
          }}
        >
          <Row s={{ gap: 8 }}>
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
            <ActionButton
              label={busy === "unpair" ? t("جارٍ…") : t("فك الربط")}
              variant="secondary"
              size="sm"
              onPress={unpair}
              disabled={!!busy}
              style={{ flexGrow: 0, minWidth: 108 }}
            />
          </Row>
        </View>
      )}

      <Segmented
        items={[
          { key: "host", label: t("هذا الجهاز مضيف") },
          { key: "guest", label: t("هذا الجهاز ضيف") },
        ]}
        value={tab}
        onChange={(value) => {
          setTab(value);
          setStatus("");
        }}
        disabled={!!busy}
        size="lg"
        style={{ marginTop: 12 }}
      />

      {tab === "host" ? (
        <View style={{ gap: 12, marginTop: 12 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("هذا الجهاز مضيف")}
          </Text>
          <M
            t={t(
              "ولّد كود اقتران وانسخه إلى الجهاز الآخر. يبقى هذا الجهاز متاحًا لاستقبال نسخته أو إرسال نسختك إليه.",
            )}
            s={{ fontSize: 11 }}
          />
          {!canHost ? (
            <M
              t={t(
                "بدء الاستقبال متاح على Android وتطبيق سطح المكتب. في المتصفح يمكنك استخدام هذا الجهاز كضيف فقط.",
              )}
              s={{ fontSize: 10, color: C.mut }}
            />
          ) : (
            <>
              <ActionButton
                label={
                  includeTelegram
                    ? t("إعدادات تيليجرام: مشمولة")
                    : t("إعدادات تيليجرام: مستبعدة")
                }
                variant={includeTelegram ? "primary" : "secondary"}
                onPress={() => setIncludeTelegram((value) => !value)}
                disabled={!!busy}
              />
              <M
                t={t(
                  "لا يُنقل رمز ربط الجهاز داخل حزمة الاقتران؛ اربط المحادثة من كل جهاز على حدة.",
                )}
                s={{ fontSize: 10, color: C.mut }}
              />
              {!server ? (
                <ActionButton
                  label={
                    busy === "start"
                      ? t("جارٍ…")
                      : hostSaved
                        ? t("إعادة تشغيل الاستقبال")
                        : t("توليد كود لربط جهاز آخر")
                  }
                  variant="success"
                  onPress={() => startHost(hostSaved ? savedPairing : null)}
                  disabled={!!busy}
                />
              ) : (
                <>
                  <M
                    t={t("العنوان: {host}:{port} · الرمز: {code}", {
                      host: server.host,
                      port: server.port,
                      code: server.code,
                    })}
                    s={{ color: C.tx, fontWeight: "700", fontSize: 12 }}
                  />
                  <CopyCode
                    value={pairing}
                    displayValue={server.code}
                    t={t}
                    inline
                    label={t("رمز الاقتران (انسخه إلى الجهاز الآخر):")}
                    hint={t(
                      "رمز الاقتران يحتوي مفتاح التشفير؛ لا تشاركه إلا مع جهازك.",
                    )}
                  />
                  <QrCode value={pairing} size={168} />
                  <M
                    t={t(
                      "امسح رمز الاقتران من الجهاز الآخر. لا تعرضه لجهاز غير موثوق؛ فهو يحتوي مفتاح التشفير.",
                    )}
                    s={{
                      fontSize: 10,
                      textAlign: "center",
                      color: C.mut,
                    }}
                  />
                  <ButtonRow>
                    <ActionButton
                      label={
                        busy === "receive"
                          ? t("جارٍ…")
                          : t("استقبال نسخة الجهاز")
                      }
                      variant="primary"
                      onPress={receiveIncoming}
                      disabled={!!busy}
                    />
                    <ActionButton
                      label={busy === "stop" ? t("جارٍ…") : t("إيقاف مؤقت")}
                      variant="secondary"
                      onPress={stop}
                      disabled={!!busy}
                    />
                  </ButtonRow>
                  <M
                    t={t(
                      "الجهاز الآخر يرسل نسخته بزر «إرسال نسختي»، ثم تستقبلها هنا. ويستطيع الجهاز الآخر سحب نسختك في أي وقت.",
                    )}
                    s={{ fontSize: 10, color: C.mut }}
                  />
                </>
              )}
            </>
          )}
        </View>
      ) : (
        <View style={{ gap: 12, marginTop: 12 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("هذا الجهاز ضيف")}
          </Text>
          <M
            t={t(
              "الصق كود الاقتران من الجهاز الآخر، ثم اختبر الاتصال وأرسل نسختك أو استقبل نسخته.",
            )}
            s={{ fontSize: 11 }}
          />
          <In
            placeholder={t("الصق كود الاقتران هنا")}
            value={pairingInput}
            onChangeText={(value) => {
              setPairingInput(value);
              setStatus("");
            }}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />
          <ButtonRow>
            <ActionButton
              label={t("مسح رمز الاقتران بالكاميرا")}
              variant="secondary"
              size="sm"
              onPress={() => setScannerOpen(true)}
              disabled={!!busy}
            />
            <ActionButton
              label={busy === "test" ? t("جارٍ…") : t("اختبار الاتصال")}
              variant="secondary"
              size="sm"
              onPress={testConnection}
              disabled={!!busy}
            />
          </ButtonRow>
          <ButtonRow>
            <ActionButton
              label={
                busy === "pull" ? t("جارٍ…") : t("استقبال نسخة الجهاز")
              }
              variant="primary"
              onPress={pull}
              disabled={!!busy}
            />
            <ActionButton
              label={busy === "send" ? t("جارٍ…") : t("إرسال نسختي")}
              variant="success"
              onPress={send}
              disabled={!!busy}
            />
          </ButtonRow>
          {guestSaved && (
            <M
              t={t(
                "يمكنك الآن إرسال نسختك أو استقبال نسخة الجهاز في أي وقت.",
              )}
              s={{ fontSize: 10, color: C.mut }}
            />
          )}
        </View>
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
          "لا تُنقل إعدادات القفل أو الإضافات. إعدادات تيليجرام اختيارية، ولا يُنقل رمز ربط الجهاز.",
        )}
        s={{ fontSize: 10, marginTop: 4, color: C.mut }}
      />
      <QrScanner
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScanned={useScannedPairing}
        t={t}
      />
    </Card>
  );
};
