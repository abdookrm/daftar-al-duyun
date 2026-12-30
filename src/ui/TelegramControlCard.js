import { useEffect, useRef, useState } from "react";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { AppState, Linking, Platform, View } from "react-native";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, M, Row } from "./components";
import { CloudProfile } from "./CloudProfile";
import { showAlert } from "./dialogs";
import { C, Text } from "./theme";
import { localeOf, translateError } from "../i18n.js";
import { logError } from "../error-log.js";
import {
  cancelTelegramLink,
  listTelegramDevices,
  pollTelegramLink,
  revokeTelegramDevice,
  startTelegramLink,
  telegramWorkerUrl,
  unlinkTelegramWorker,
} from "../telegram-worker";

const BACKUP_CLOUD_KEYS = [
  "telegramLastFileId",
  "telegramLastFileName",
  "telegramLastUploadedAt",
  "telegramLastDbFileId",
  "telegramLastDbFileName",
  "telegramLastDbUploadedAt",
  "telegramLastDbMessageId",
  "telegramLastStatsFileId",
  "telegramLastStatsFileName",
  "telegramLastStatsUploadedAt",
  "telegramLastStatsMessageId",
  "telegramLastAutoSyncAt",
  "telegramAutoSync",
  "telegramDeleteOld",
  "telegramFileHistory",
  "telegramStats",
  "telegramRevision",
  "telegramBackupProof",
];

const withoutBackupFields = (cloud) => {
  const next = { ...(cloud || {}) };
  for (const key of BACKUP_CLOUD_KEYS) delete next[key];
  return next;
};

const newClientSecret = () =>
  Array.from(Crypto.getRandomBytes(24), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

export const TelegramControlCard = ({ state, settings, onSave, t, lang }) => {
  const cloud = settings?.cloud || {};
  const workerUrl = telegramWorkerUrl(cloud.telegramWorkerUrl);
  const [deviceToken, setDeviceToken] = useState(
    String(cloud.telegramDeviceToken || ""),
  );
  const [chatTitle, setChatTitle] = useState(
    String(cloud.telegramChatTitle || ""),
  );
  const [chatUser, setChatUser] = useState(
    String(cloud.telegramChatUserId || cloud.telegramChatId || ""),
  );
  const [chatAvatar, setChatAvatar] = useState(
    String(cloud.telegramChatAvatar || ""),
  );
  const [telegram, setTelegram] = useState(String(cloud.telegram || ""));
  const [linkCode, setLinkCode] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkSecret, setLinkSecret] = useState("");
  const [linkCandidate, setLinkCandidate] = useState(null);
  const [linkWaiting, setLinkWaiting] = useState(false);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [devices, setDevices] = useState([]);
  const [devicesBusy, setDevicesBusy] = useState("");
  const pollRef = useRef(null);

  const loadDevices = async (token) => {
    if (!String(token || "").trim()) {
      setDevices([]);
      return;
    }
    try {
      setDevices(await listTelegramDevices({ workerUrl, deviceToken: token }));
    } catch (error) {
      setDevices([]);
      logError(error, "Telegram devices");
    }
  };

  useEffect(() => {
    loadDevices(deviceToken);
  }, [deviceToken, workerUrl]);

  const stopPoll = () => {
    if (pollRef.current?.timer) clearInterval(pollRef.current.timer);
    pollRef.current = null;
    setLinkWaiting(false);
  };

  useEffect(() => () => stopPoll(), []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") pollRef.current?.tick?.();
    });
    return () => subscription?.remove?.();
  }, []);

  const saveLinked = (linked) => {
    const chat = linked?.chat || {};
    const next = withoutBackupFields({
      ...cloud,
      telegram: chat.username || "",
      telegramDeviceToken: linked.deviceToken,
      telegramChatId: chat.chatId || "",
      telegramChatUserId: chat.userId || chat.chatId || "",
      telegramChatTitle: chat.name || chat.title || "",
      telegramChatAvatar: chat.avatar || "",
      telegramAccount: chat,
      telegramAccountLinkedChat: true,
      telegramLinkedAt: Date.now(),
    });
    onSave(next);
    setDeviceToken(String(next.telegramDeviceToken || ""));
    setChatTitle(String(next.telegramChatTitle || ""));
    setChatUser(String(next.telegramChatUserId || ""));
    setChatAvatar(String(next.telegramChatAvatar || ""));
    setTelegram(String(next.telegram || ""));
    setStatus(
      t("تم ربط محادثة تيليجرام: {title}", {
        title: next.telegramChatTitle || next.telegram || t("حساب تيليجرام"),
      }),
    );
  };

  const startPoll = (code, secret) => {
    stopPoll();
    const poll = { timer: null, busy: false, deadline: Date.now() + 120000 };
    pollRef.current = poll;
    setLinkWaiting(true);
    const tick = async () => {
      if (pollRef.current !== poll || poll.busy) return;
      if (Date.now() > poll.deadline) {
        stopPoll();
        setStatus(
          t(
            "انتهت مهلة الربط التلقائي. أرسل /start {code} للبوت ثم اضغط «تأكيد الربط».",
            { code },
          ),
        );
        return;
      }
      poll.busy = true;
      try {
        const linked = await pollTelegramLink(workerUrl, code, secret);
        if (linked?.linked) {
          stopPoll();
          setLinkCandidate(linked);
          setStatus(t("تمت الموافقة. أكد الربط داخل التطبيق."));
        } else if (linked?.rejected) {
          stopPoll();
          setLinkCode("");
          setLinkUrl("");
          setStatus(t("تم رفض ربط المحادثة من تيليجرام."));
        } else if (linked?.pending) {
          const name =
            linked.pendingChat?.name || linked.pendingChat?.username || "";
          setStatus(
            name
              ? t("بانتظار موافقة الحساب {name} داخل تيليجرام…", { name })
              : t("بانتظار تأكيد الربط من تيليجرام…"),
          );
        }
      } catch (error) {
        if (/invalid_secret|تحقق الربط/i.test(String(error?.message || ""))) {
          stopPoll();
          setStatus(translateError(lang, error));
        }
      } finally {
        poll.busy = false;
      }
    };
    poll.tick = tick;
    poll.timer = setInterval(tick, 2000);
    tick();
  };

  const beginLink = async () => {
    setBusy("link");
    setStatus("");
    try {
      const secret = newClientSecret();
      const started = await startTelegramLink(workerUrl, secret, {
        platform: Platform.OS,
        appVersion: Constants.expoConfig?.version,
      });
      setLinkSecret(secret);
      setLinkCode(started.code);
      setLinkUrl(started.url);
      setLinkCandidate(null);
      startPoll(started.code, secret);
      if (started.url) await Linking.openURL(started.url).catch(() => null);
      setStatus(
        t("افتح البوت من حسابك الخاص وأرسل الأمر ثم اضغط «تأكيد الربط»."),
      );
    } catch (error) {
      logError(error, "Telegram link");
      showAlert(t("تعذّر الربط"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const cancelLink = async () => {
    if (!linkCode) return;
    setBusy("cancel");
    try {
      await cancelTelegramLink(workerUrl, linkCode, linkSecret);
    } catch (error) {}
    stopPoll();
    setLinkCode("");
    setLinkUrl("");
    setLinkSecret("");
    setLinkCandidate(null);
    setBusy("");
    setStatus(t("تم إلغاء طلب الربط."));
  };

  const confirmLink = async () => {
    if (!linkCandidate) return;
    setBusy("confirm");
    try {
      saveLinked(linkCandidate);
      setLinkCode("");
      setLinkUrl("");
      setLinkSecret("");
      setLinkCandidate(null);
    } finally {
      setBusy("");
    }
  };

  const unlink = () => {
    showAlert(
      t("إلغاء الربط"),
      t(
        "إلغاء الربط يوقف الإشعارات والتنبيهات لهذه المحادثة. لا تُحذف بياناتك المحلية.",
      ),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("إلغاء الربط"),
          style: "destructive",
          onPress: async () => {
            setBusy("unlink");
            try {
              if (deviceToken)
                await unlinkTelegramWorker({ workerUrl, deviceToken }).catch(
                  () => null,
                );
              const next = withoutBackupFields({
                ...cloud,
                telegram: "",
                telegramDeviceToken: "",
                telegramChatId: "",
                telegramChatUserId: "",
                telegramChatTitle: "",
                telegramChatAvatar: "",
                telegramAccount: null,
                telegramAccountLinkedChat: false,
              });
              onSave(next);
              setDeviceToken("");
              setChatTitle("");
              setChatUser("");
              setChatAvatar("");
              setTelegram("");
              setStatus(t("تم إلغاء ربط المحادثة. يمكنك ربط محادثة أخرى."));
            } catch (error) {
              logError(error, "Telegram unlink");
              showAlert(t("تعذّر إلغاء الربط"), translateError(lang, error));
            } finally {
              setBusy("");
            }
          },
        },
      ],
    );
  };

  const removeDevice = (item) => {
    showAlert(t("إلغاء الجهاز"), t("سيُفصل هذا الجهاز عن تيليجرام، ويتوقف عن استقبال الإشعارات. لن تتأثر بياناتك."), [
      { text: t("إلغاء"), style: "cancel" },
      {
        text: t("إلغاء الجهاز"),
        style: "destructive",
        onPress: async () => {
          setDevicesBusy(item.id);
          try {
            await revokeTelegramDevice({ workerUrl, deviceToken, id: item.id });
            setStatus(t("تم إلغاء الجهاز."));
            await loadDevices(deviceToken);
          } catch (error) {
            logError(error, "Telegram device revoke");
            showAlert(t("تعذّر إلغاء الجهاز"), translateError(lang, error));
          } finally {
            setDevicesBusy("");
          }
        },
      },
    ]);
  };

  const deviceLabel = (item) =>
    [item.platform || t("جهاز غير معروف"), item.appVersion]
      .filter(Boolean)
      .join(" · ");

  const linked = Boolean(deviceToken);
  const profileName =
    chatTitle || (telegram ? `@${telegram}` : "") || t("حساب تيليجرام");
  const profileSubtitle = [
    telegram ? `@${telegram}` : "",
    chatUser ? `ID ${chatUser}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const notificationsEnabled = state?.settings?.notificationsEnabled !== false;

  return (
    <Card>
      <M
        t={t(
          "اربط هوية تيليجرام بحسابك. هذا ربط الحساب فقط، وليس مزامنة النسخ.",
        )}
        s={{ marginVertical: 8 }}
      />
      {linked ? (
        <View style={{ gap: 12 }}>
          <CloudProfile
            name={profileName}
            subtitle={profileSubtitle || t("تيليجرام · متصل")}
            avatarUri={chatAvatar}
            size={46}
          />
          <Row s={{ gap: 8 }}>
            <Text style={{ color: C.mut, fontSize: 12, flex: 1 }}>
              {t("الإشعارات")}:{" "}
              {notificationsEnabled ? t("مفعّلة") : t("متوقفة")}
            </Text>
            <Text style={{ color: C.mut, fontSize: 12 }}>
              {t("مركز التحكم")}: Telegram
            </Text>
          </Row>
          {devices.length > 0 && (
            <View style={{ gap: 6 }}>
              <M
                t={t("الأجهزة المرتبطة")}
                s={{ fontWeight: "800", fontSize: 12, color: C.mut }}
              />
              {devices.map((item) => (
                <Row key={item.id} s={{ gap: 8, alignItems: "center" }}>
                  <Text style={{ color: C.mut, fontSize: 12, flex: 1 }}>
                    {deviceLabel(item)}
                    {item.linkedAt
                      ? ` — ${new Date(item.linkedAt).toLocaleDateString(localeOf(lang))}`
                      : ""}
                  </Text>
                  {item.current ? (
                    <Text style={{ color: C.mut, fontSize: 12 }}>
                      {t("هذا الجهاز")}
                    </Text>
                  ) : (
                    <ActionButton
                      label={
                        devicesBusy === item.id ? t("جارٍ…") : t("إلغاء الجهاز")
                      }
                      variant="secondary"
                      onPress={() => removeDevice(item)}
                      disabled={!!devicesBusy}
                    />
                  )}
                </Row>
              ))}
            </View>
          )}
          <ButtonRow>
            <ActionButton
              label={busy === "unlink" ? t("جارٍ…") : t("إلغاء الربط")}
              variant="secondary"
              onPress={unlink}
              disabled={!!busy}
            />
          </ButtonRow>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <ButtonRow>
            <ActionButton
              label={busy === "link" ? t("جارٍ…") : t("ربط الحساب")}
              onPress={beginLink}
              disabled={!!busy || linkWaiting}
            />
          </ButtonRow>
          {!!linkCode && (
            <View style={{ gap: 8 }}>
              <M
                t={t("كود الربط: {code}", { code: linkCode })}
                s={{ fontWeight: "800", fontSize: 13, color: C.priText }}
              />
              {!!linkUrl && (
                <ActionButton
                  label={t("فتح البوت")}
                  variant="secondary"
                  onPress={() => Linking.openURL(linkUrl).catch(() => null)}
                />
              )}
              {linkWaiting && !linkCandidate && (
                <M
                  t={t("بانتظار تأكيد الربط من تيليجرام…")}
                  s={{ color: C.mut }}
                />
              )}
              {!!linkCandidate && (
                <ButtonRow>
                  <ActionButton
                    label={busy === "confirm" ? t("جارٍ…") : t("تأكيد الربط")}
                    onPress={confirmLink}
                    disabled={!!busy}
                  />
                  <ActionButton
                    label={t("إلغاء")}
                    variant="secondary"
                    onPress={cancelLink}
                    disabled={!!busy}
                  />
                </ButtonRow>
              )}
              {!linkCandidate && (
                <ActionButton
                  label={t("إلغاء")}
                  variant="secondary"
                  onPress={cancelLink}
                  disabled={!!busy}
                />
              )}
            </View>
          )}
        </View>
      )}
      {!!status && (
        <M t={status} s={{ color: C.mut, fontSize: 12, marginTop: 8 }} />
      )}
    </Card>
  );
};
