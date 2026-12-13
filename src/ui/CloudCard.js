import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  Linking,
  TouchableOpacity as T,
  View,
} from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { showAlert } from "./dialogs";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, In, M, Row, Sheet } from "./components";
import { Icon } from "./Icon";
import { C, G, Text } from "./theme";
import { CloudProfile } from "./CloudProfile";
import { CopyCode } from "./CopyCode";
import { QrCode } from "./QrCode";
import { QrScanner } from "./QrScanner";
import { canAutoSync, autoSyncRemainingMs } from "../cloud-config";
import {
  shareBackupFile,
  uploadTelegramBackup,
  uploadTelegramStats,
  downloadTelegramBackup,
  downloadTelegramStats,
  cleanupTelegramFiles,
  deleteTelegramMessage,
  cancelTelegramLink,
  listTelegramBackups,
  pollTelegramLink,
  startTelegramLink,
  unlinkTelegramWorker,
  validateTelegramWorker,
} from "../cloud";
import { getTelegramStatus, telegramWorkerUrl } from "../telegram-worker";
import { translateError } from "../i18n";
import { formatAmount } from "../format";
import { backupTimestamp, mergeTelegramFileHistory } from "../cloud-core";
import { backupProofFromLock, verifyBackupPassword } from "../backup-auth.js";
import { isExperimentalMacFeatureDisabled } from "../experimental";

const appVersion = () => String(Constants.expoConfig?.version || "");

const newLinkSecret = () =>
  Array.from(Crypto.getRandomBytes(24), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const statsSummary = (stats, t) =>
  [
    t("المتبقي لي: {amount}", {
      amount: formatAmount(stats.totals.owedToMe, stats.currency),
    }),
    t("المتبقي عليّ: {amount}", {
      amount: formatAmount(stats.totals.owedByMe, stats.currency),
    }),
    t("الفرق بين السجلين: {amount}", {
      amount: formatAmount(stats.totals.net, stats.currency),
    }),
    t("الزبائن: {n} · الديون: {d} · الدفعات: {p}", {
      n: stats.counts.contacts,
      d: stats.counts.debts,
      p: stats.counts.payments,
    }),
  ].join("\n");

export const CloudCard = ({
  state,
  settings,
  lockConfig,
  onSave,
  onRestore,
  onSyncNow,
  requestLockPin,
  requestLockSecret,
  t,
  lang,
}) => {
  const cloud = settings?.cloud || {};
  const [telegram, setTelegram] = useState(String(cloud.telegram || ""));
  const [deviceToken, setDeviceToken] = useState(
    String(cloud.telegramDeviceToken || ""),
  );
  const [chatId, setChatId] = useState(String(cloud.telegramChatId || ""));
  const [chatUserId, setChatUserId] = useState(
    String(cloud.telegramChatUserId || cloud.telegramChatId || ""),
  );
  const [chatAvatar, setChatAvatar] = useState(
    String(cloud.telegramChatAvatar || ""),
  );
  const [openPanel, setOpenPanel] = useState("");
  const [linkCode, setLinkCode] = useState("");
  const [linkSecret, setLinkSecret] = useState("");
  const [linkPendingName, setLinkPendingName] = useState("");
  const [botLink, setBotLink] = useState("");
  const [miniAppLink, setMiniAppLink] = useState("");
  const [linkWaiting, setLinkWaiting] = useState(false);
  const [linkCandidate, setLinkCandidate] = useState(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const qrCameraDisabled = isExperimentalMacFeatureDisabled("qrCamera");
  const linkPollRef = useRef(null);
  const linkAppliedRef = useRef(false);
  const [chatTitle, setChatTitle] = useState(
    String(cloud.telegramChatTitle || ""),
  );
  const chatTitleRef = useRef(String(cloud.telegramChatTitle || ""));
  const updateChatTitle = (value) => {
    const next = String(value || "");
    chatTitleRef.current = next;
    setChatTitle(next);
  };
  const [chatPhotoPath, setChatPhotoPath] = useState(
    String(cloud.telegramChatPhotoPath || ""),
  );
  const [remoteBackups, setRemoteBackups] = useState([]);
  const [selectedBackupId, setSelectedBackupId] = useState("");
  const [syncPassword, setSyncPassword] = useState("");
  const [dbFileId, setDbFileId] = useState(
    String(cloud.telegramLastDbFileId || cloud.telegramLastFileId || ""),
  );
  const [dbFileName, setDbFileName] = useState(
    String(cloud.telegramLastDbFileName || cloud.telegramLastFileName || ""),
  );
  const [dbUploadedAt, setDbUploadedAt] = useState(
    String(
      cloud.telegramLastDbUploadedAt || cloud.telegramLastUploadedAt || "",
    ),
  );
  const [statsFileId, setStatsFileId] = useState(
    String(cloud.telegramLastStatsFileId || ""),
  );
  const [statsFileName, setStatsFileName] = useState(
    String(cloud.telegramLastStatsFileName || ""),
  );
  const [statsUploadedAt, setStatsUploadedAt] = useState(
    String(cloud.telegramLastStatsUploadedAt || ""),
  );
  const [dbMessageId, setDbMessageId] = useState(
    String(cloud.telegramLastDbMessageId || ""),
  );
  const [statsMessageId, setStatsMessageId] = useState(
    String(cloud.telegramLastStatsMessageId || ""),
  );
  const [autoSync, setAutoSync] = useState(Boolean(cloud.telegramAutoSync));
  const [deleteOld, setDeleteOld] = useState(Boolean(cloud.telegramDeleteOld));
  const [lastAutoSyncAt, setLastAutoSyncAt] = useState(
    String(cloud.telegramLastAutoSyncAt || ""),
  );
  const [fileHistory, setFileHistory] = useState(
    Array.isArray(cloud.telegramFileHistory)
      ? cloud.telegramFileHistory
      : [],
  );
  const [stats, setStats] = useState(cloud.telegramStats || null);
  const [botName, setBotName] = useState("");
  const cloudDeviceTokenRef = useRef(cloud.telegramDeviceToken);
  const cloudChatRef = useRef(
    `${cloud.telegramChatId || ""}\u0000${cloud.telegramChatTitle || ""}`,
  );
  useEffect(() => {
    setTelegram(String(cloud.telegram || ""));
  }, [cloud.telegram]);
  useEffect(() => {
    if (cloudDeviceTokenRef.current === cloud.telegramDeviceToken) return;
    cloudDeviceTokenRef.current = cloud.telegramDeviceToken;
    setDeviceToken(String(cloud.telegramDeviceToken || ""));
  }, [cloud.telegramDeviceToken]);
  useEffect(() => {
    const next = `${cloud.telegramChatId || ""}\u0000${cloud.telegramChatTitle || ""}`;
    if (cloudChatRef.current === next) return;
    cloudChatRef.current = next;
    setChatId(String(cloud.telegramChatId || ""));
    updateChatTitle(String(cloud.telegramChatTitle || ""));
  }, [cloud.telegramChatId, cloud.telegramChatTitle]);
  useEffect(() => {
    setChatUserId(
      String(cloud.telegramChatUserId || cloud.telegramChatId || ""),
    );
  }, [cloud.telegramChatUserId, cloud.telegramChatId]);
  useEffect(() => {
    setChatAvatar(String(cloud.telegramChatAvatar || ""));
  }, [cloud.telegramChatAvatar]);
  useEffect(() => {
    setChatPhotoPath(String(cloud.telegramChatPhotoPath || ""));
  }, [cloud.telegramChatPhotoPath]);
  useEffect(() => {
    setDbFileId(
      String(cloud.telegramLastDbFileId || cloud.telegramLastFileId || ""),
    );
    setDbFileName(
      String(cloud.telegramLastDbFileName || cloud.telegramLastFileName || ""),
    );
    setDbUploadedAt(
      String(
        cloud.telegramLastDbUploadedAt || cloud.telegramLastUploadedAt || "",
      ),
    );
    setDbMessageId(String(cloud.telegramLastDbMessageId || ""));
    setStatsFileId(String(cloud.telegramLastStatsFileId || ""));
    setStatsFileName(String(cloud.telegramLastStatsFileName || ""));
    setStatsUploadedAt(String(cloud.telegramLastStatsUploadedAt || ""));
    setStatsMessageId(String(cloud.telegramLastStatsMessageId || ""));
    setAutoSync(Boolean(cloud.telegramAutoSync));
    setDeleteOld(Boolean(cloud.telegramDeleteOld));
    setLastAutoSyncAt(String(cloud.telegramLastAutoSyncAt || ""));
    setFileHistory(
      Array.isArray(cloud.telegramFileHistory)
        ? cloud.telegramFileHistory
        : [],
    );
    setStats(cloud.telegramStats || null);
  }, [
    cloud.telegramLastDbFileId,
    cloud.telegramLastDbFileName,
    cloud.telegramLastDbUploadedAt,
    cloud.telegramLastDbMessageId,
    cloud.telegramLastFileId,
    cloud.telegramLastFileName,
    cloud.telegramLastUploadedAt,
    cloud.telegramLastStatsFileId,
    cloud.telegramLastStatsFileName,
    cloud.telegramLastStatsUploadedAt,
    cloud.telegramLastStatsMessageId,
    cloud.telegramLastAutoSyncAt,
    cloud.telegramFileHistory,
    cloud.telegramAutoSync,
    cloud.telegramDeleteOld,
    cloud.telegramStats,
  ]);
  const [busy, setBusy] = useState("");
  const busyRef = useRef(false);
  const cleanupRef = useRef(false);
  const [status, setStatus] = useState("");
  const databaseBackups = useMemo(() => {
    const byId = new Map();
    for (const entry of [
      ...(Array.isArray(fileHistory) ? fileHistory : []),
      ...(Array.isArray(remoteBackups) ? remoteBackups : []),
    ]) {
      if (!entry || entry.kind !== "database") continue;
      const messageId = String(entry.messageId || "");
      if (!messageId) continue;
      const previous = byId.get(messageId) || {};
      byId.set(messageId, {
        ...previous,
        ...entry,
        proof: entry.proof || previous.proof || null,
      });
    }
    return [...byId.values()].sort(
      (left, right) => backupTimestamp(left.date) - backupTimestamp(right.date),
    );
  }, [fileHistory, remoteBackups]);
  const selectedBackup =
    databaseBackups.find(
      (entry) => String(entry.messageId) === String(selectedBackupId),
    ) || databaseBackups[databaseBackups.length - 1];
  const backupHealth = useMemo(() => {
    const uploaded = backupTimestamp(dbUploadedAt);
    const ageDays = uploaded
      ? Math.max(0, Math.floor((Date.now() - uploaded) / 86400000))
      : null;
    return {
      uploaded,
      ageDays,
      stale: ageDays == null || ageDays > 7,
      counts: {
        contacts: Array.isArray(state?.contacts) ? state.contacts.length : 0,
        debts: Array.isArray(state?.debts) ? state.debts.length : 0,
        pays: Array.isArray(state?.pays) ? state.pays.length : 0,
      },
    };
  }, [dbUploadedAt, state]);
  const workerUrl = telegramWorkerUrl(cloud.telegramWorkerUrl);
  const profileName =
    chatTitle || (telegram ? `@${telegram}` : "") || t("حساب تيليجرام");
  const profileSubtitle = [
    telegram ? `@${telegram}` : "",
    chatUserId ? `ID ${chatUserId}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const profileAvatar = chatAvatar;
  const values = () => ({
    whatsapp: String(cloud.whatsapp || "").trim(),
    telegram: telegram.trim().replace(/^@+/, ""),
    telegramWorkerUrl: workerUrl,
    telegramDeviceToken: deviceToken.trim(),
    telegramChatId: chatId.trim(),
    telegramChatTitle: chatTitleRef.current.trim(),
    telegramChatUserId: String(chatUserId || chatId).trim(),
    telegramChatAvatar: chatAvatar,
    telegramChatPhotoPath: chatPhotoPath,
    telegramLastFileId: dbFileId,
    telegramLastFileName: dbFileName,
    telegramLastUploadedAt: dbUploadedAt,
    telegramLastDbFileId: dbFileId,
    telegramLastDbFileName: dbFileName,
    telegramLastDbUploadedAt: dbUploadedAt,
    telegramLastStatsFileId: statsFileId,
    telegramLastStatsFileName: statsFileName,
    telegramLastStatsUploadedAt: statsUploadedAt,
    telegramLastDbMessageId: dbMessageId,
    telegramLastStatsMessageId: statsMessageId,
    telegramAutoSync: autoSync,
    telegramDeleteOld: deleteOld,
    telegramLastAutoSyncAt: lastAutoSyncAt,
    telegramFileHistory: fileHistory,
    telegramStats: stats || undefined,
    telegramAccount: cloud.telegramAccount || null,
    telegramAccountLinkedChat: Boolean(cloud.telegramAccountLinkedChat),
    telegramRevision: Number(cloud.telegramRevision) || 0,
  });
  const save = () => {
    if (busyRef.current || cleanupRef.current) return;
    onSave(values());
    setStatus(t("تم حفظ بيانات النسخ السحابي."));
  };
  const togglePanel = (name) =>
    setOpenPanel((current) => (current === name ? "" : name));
  const ensureChat = async () => {
    if (!deviceToken.trim())
      throw new Error(t("اربط محادثة تيليجرام أولًا."));
    return chatId.trim();
  };
  const stopLinkPoll = () => {
    const poll = linkPollRef.current;
    if (!poll) return;
    if (poll.timer) clearInterval(poll.timer);
    if (poll.subscription?.remove) poll.subscription.remove();
    linkPollRef.current = null;
  };
  const applyLinkedChat = async (linked) => {
    if (!linked?.linked || linkAppliedRef.current) return false;
    linkAppliedRef.current = true;
    const chat = linked.chat || {};
    const nextToken = linked.deviceToken;
    const nextName = chat.name || chat.title || "";
    const nextUsername = chat.username || "";
    const nextUserId = chat.userId || chat.chatId || "";
    const nextAvatar = chat.avatar || "";
    setDeviceToken(nextToken);
    setChatId(chat.chatId);
    updateChatTitle(nextName);
    setChatPhotoPath("");
    setChatUserId(nextUserId);
    setChatAvatar(nextAvatar);
    if (nextUsername) setTelegram(nextUsername);
    setBotName(nextUsername ? `@${nextUsername}` : nextName);
    setDbFileId("");
    setDbFileName("");
    setDbUploadedAt("");
    setStatsFileId("");
    setStatsFileName("");
    setStatsUploadedAt("");
    setDbMessageId("");
    setStatsMessageId("");
    setFileHistory([]);
    setRemoteBackups([]);
    setSelectedBackupId("");
    setSyncPassword("");
    setStats(null);
    setLastAutoSyncAt("");
    setLinkCode("");
    setLinkSecret("");
    setLinkPendingName("");
    setLinkCandidate(null);
    setBotLink("");
    setMiniAppLink("");
    setLinkWaiting(false);
    setQrOpen(false);
    const linkedValues = {
      telegram: nextUsername,
      telegramDeviceToken: nextToken,
      telegramChatId: chat.chatId,
      telegramChatTitle: nextName,
      telegramChatUserId: nextUserId,
      telegramChatAvatar: nextAvatar,
      telegramChatPhotoPath: "",
      telegramLastFileId: "",
      telegramLastFileName: "",
      telegramLastUploadedAt: "",
      telegramLastDbFileId: "",
      telegramLastDbFileName: "",
      telegramLastDbUploadedAt: "",
      telegramLastDbMessageId: "",
      telegramLastStatsFileId: "",
      telegramLastStatsFileName: "",
      telegramLastStatsUploadedAt: "",
      telegramLastStatsMessageId: "",
      telegramLastAutoSyncAt: "",
      telegramFileHistory: [],
      telegramStats: null,
    };
    onSave({ ...values(), ...linkedValues });
    const found = await listTelegramBackups({
      workerUrl,
      deviceToken: nextToken,
      kind: "database",
    }).catch(() => []);
    setRemoteBackups(found);
    const latest = found[found.length - 1];
    if (latest) {
      setSelectedBackupId(String(latest.messageId));
      setDbFileId(latest.fileId || "");
      setDbFileName(latest.fileName || "");
      setDbUploadedAt(latest.date || "");
      setDbMessageId(latest.messageId || "");
      onSave({
        ...values(),
        ...linkedValues,
        telegramLastFileId: latest.fileId || "",
        telegramLastFileName: latest.fileName || "",
        telegramLastUploadedAt: latest.date || "",
        telegramLastDbFileId: latest.fileId || "",
        telegramLastDbFileName: latest.fileName || "",
        telegramLastDbUploadedAt: latest.date || "",
        telegramLastDbMessageId: latest.messageId || "",
      });
    }
    setStatus(t("تم ربط محادثة تيليجرام: {title}", { title: nextName }));
    return true;
  };
  const startLinkPoll = (code, secret) => {
    stopLinkPoll();
    const poll = {
      timer: null,
      subscription: null,
      deadline: Date.now() + 120000,
      busy: false,
    };
    linkPollRef.current = poll;
    setLinkWaiting(true);
    const tick = async () => {
      if (
        linkPollRef.current !== poll ||
        linkAppliedRef.current ||
        poll.busy
      )
        return;
      if (Date.now() > poll.deadline) {
        stopLinkPoll();
        setLinkWaiting(false);
        setStatus(
          t(
            "انتهت مهلة الربط التلقائي. أرسل /start {code} للبوت ثم اضغط «تأكيد الربط».",
            { code },
          ),
        );
        return;
      }
      if (AppState.currentState !== "active") return;
      poll.busy = true;
      try {
        const linked = await pollTelegramLink(workerUrl, code, secret);
        if (linked?.linked) {
          stopLinkPoll();
          setLinkWaiting(false);
          setQrOpen(false);
          setLinkCandidate(linked);
          const name =
            linked.chat?.name ||
            linked.chat?.title ||
            linked.chat?.username ||
            "";
          setStatus(
            name
              ? t("تمت الموافقة من {name}. أكد الربط داخل التطبيق.", {
                  name,
                })
              : t("تمت الموافقة. أكد الربط داخل التطبيق."),
          );
        } else if (linked?.rejected) {
          stopLinkPoll();
          setLinkWaiting(false);
          setLinkCode("");
          setLinkSecret("");
          setLinkPendingName("");
          setBotLink("");
          setMiniAppLink("");
          setQrOpen(false);
          setStatus(t("تم رفض ربط المحادثة من تيليجرام."));
        } else if (linked?.pending) {
          const pendingName =
            linked.pendingChat?.name || linked.pendingChat?.username || "";
          setLinkPendingName(pendingName);
          setStatus(
            pendingName
              ? t("بانتظار موافقة الحساب {name} داخل تيليجرام…", {
                  name: pendingName,
                })
              : t("بانتظار تأكيد الربط من تيليجرام…"),
          );
        }
      } catch (error) {
        if (/تحقق الربط|invalid_secret/i.test(String(error?.message || ""))) {
          stopLinkPoll();
          setLinkWaiting(false);
          setStatus(translateError(lang, error));
        }
        // Otherwise keep waiting while Telegram delivers the /start update.
      } finally {
        poll.busy = false;
      }
    };
    poll.timer = setInterval(tick, 2000);
    poll.subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") tick();
    });
    tick();
  };
  useEffect(() => {
    if (!linkCode) return undefined;
    startLinkPoll(linkCode, linkSecret);
    return () => stopLinkPoll();
  }, [linkCode, linkSecret, workerUrl]);
  const useScannedLink = async (value) => {
    setScannerOpen(false);
    const target = String(value || "").trim();
    if (!/^https:\/\/t\.me\//i.test(target)) {
      setStatus(t("رمز QR لا يحتوي رابط تيليجرام صالحًا."));
      return;
    }
    try {
      await Linking.openURL(target);
      setStatus(
        t("تم فتح رابط الربط من الرمز. أكمل الموافقة داخل تيليجرام."),
      );
    } catch (error) {
      setStatus(t("تعذّر فتح رابط تيليجرام من الرمز."));
    }
  };
  const beginLink = async () => {
    const secret = newLinkSecret();
    const started = await startTelegramLink(workerUrl, secret);
    linkAppliedRef.current = false;
    setLinkCode(started.code);
    setLinkSecret(secret);
    setLinkPendingName("");
    setLinkCandidate(null);
    setBotLink(started.url);
    setMiniAppLink(started.appUrl || started.url);
    setBotName("");
    setOpenPanel("link");
    setQrOpen(true);
    setStatus(
      t(
        "امسح رمز QR من جهاز آخر، أو افتح تيليجرام ثم اضغط «موافقة». لن يكتمل الربط قبل الموافقة.",
      ),
    );
  };

  const cancelLink = async () => {
    if (!linkCode) return;
    try {
      await cancelTelegramLink(workerUrl, linkCode, linkSecret);
      setStatus(t("تم إلغاء طلب الربط."));
    } catch (error) {
      setStatus(translateError(lang, error));
    } finally {
      stopLinkPoll();
      setLinkWaiting(false);
      setLinkCode("");
      setLinkSecret("");
      setLinkPendingName("");
      setBotLink("");
      setMiniAppLink("");
      setQrOpen(false);
    }
  };

  const confirmLink = async () => {
    const candidate = linkCandidate;
    if (!candidate) return;
    setLinkCandidate(null);
    const applied = await applyLinkedChat(candidate);
    if (!applied) setStatus(t("تم ربط المحادثة بالفعل."));
  };

  const rejectLink = async () => {
    const candidate = linkCandidate;
    setLinkCandidate(null);
    await cancelTelegramLink(workerUrl, linkCode, linkSecret).catch(
      () => null,
    );
    if (candidate?.deviceToken) {
      await unlinkTelegramWorker({
        workerUrl,
        deviceToken: candidate.deviceToken,
      }).catch(() => null);
    }
    stopLinkPoll();
    setLinkWaiting(false);
    setLinkCode("");
    setLinkSecret("");
    setLinkPendingName("");
    setBotLink("");
    setMiniAppLink("");
    setQrOpen(false);
    setStatus(t("تم رفض ربط المحادثة."));
  };
  const confirmOldBackupDeletion = (previous) =>
    new Promise((resolve) => {
      if (!deleteOld || !previous) {
        resolve(true);
        return;
      }
      showAlert(
        t("حذف النسخة السحابية القديمة"),
        t(
          "سيتم حذف النسخة القديمة بعد نجاح الرفع الجديد. هل تريد المتابعة؟",
        ),
        [
          { text: t("إلغاء"), style: "cancel", onPress: () => resolve(false) },
          {
            text: t("حذف القديمة"),
            style: "destructive",
            onPress: () => resolve(true),
          },
        ],
      );
    });
  const run = async (kind) => {
    if (busyRef.current || cleanupRef.current) return;
    const isCleanup = kind === "cleanup";
    if (!isCleanup) {
      busyRef.current = true;
      setBusy(kind);
    }
    setStatus("");
    try {
      if (kind === "share") {
        await shareBackupFile(state, {
          dialogTitle: t("نسخة احتياطية دفتر الديون"),
          tag: "cloud",
        });
        setStatus(
          t(
            "تم فتح مشاركة الملف. اختر واتساب أو تيليجرام ثم المحادثة الخاصة بك.",
          ),
        );
      } else if (kind === "test") {
        const chat = await validateTelegramWorker(workerUrl, deviceToken);
        const remoteStatus = await getTelegramStatus(
          workerUrl,
          deviceToken,
        ).catch(() => null);
        const nextName = chat.name || chat.title || chatTitle;
        const nextUsername = chat.username || telegram;
        const nextUserId = chat.userId || chat.chatId || chatId;
        const nextAvatar = chat.avatar || chatAvatar;
        setBotName(nextUsername ? `@${nextUsername}` : nextName);
        updateChatTitle(nextName);
        if (nextUsername) setTelegram(nextUsername);
        setChatUserId(nextUserId);
        setChatAvatar(nextAvatar);
        const nextDb = remoteStatus?.database;
        const nextStats = remoteStatus?.stats;
        if (remoteStatus) {
          setDbFileId(nextDb?.fileId || "");
          setDbFileName(nextDb?.fileName || "");
          setDbUploadedAt(nextDb?.date || "");
          setDbMessageId(nextDb?.messageId || "");
          setStatsFileId(nextStats?.fileId || "");
          setStatsFileName(nextStats?.fileName || "");
          setStatsUploadedAt(nextStats?.date || "");
          setStatsMessageId(nextStats?.messageId || "");
        }
        onSave({
          ...values(),
          telegram: nextUsername,
          telegramChatTitle: nextName,
          telegramChatUserId: nextUserId,
          telegramChatAvatar: nextAvatar,
          ...(remoteStatus
            ? {
                telegramLastDbFileId: nextDb?.fileId || "",
                telegramLastDbFileName: nextDb?.fileName || "",
                telegramLastDbUploadedAt: nextDb?.date || "",
                telegramLastDbMessageId: nextDb?.messageId || "",
                telegramLastStatsFileId: nextStats?.fileId || "",
                telegramLastStatsFileName: nextStats?.fileName || "",
                telegramLastStatsUploadedAt: nextStats?.date || "",
                telegramLastStatsMessageId: nextStats?.messageId || "",
              }
            : null),
        });
        setStatus(
          t("تم التحقق من الاتصال: {name}", {
            name: nextUsername ? `@${nextUsername}` : nextName,
          }),
        );
      } else if (kind === "new-link") {
        setLinkCode("");
        await beginLink();
      } else if (kind === "link") {
        if (!linkCode) {
          await beginLink();
          return;
        }
        const linked = await pollTelegramLink(
          workerUrl,
          linkCode,
          linkSecret,
        );
        if (!linked.linked) {
          setStatus(
            linked.pending
              ? t("بانتظار تأكيد الربط من تيليجرام…")
              : t(
                  "لم يتم العثور على الربط بعد. أرسل: /start {code} إلى البوت من حسابك الخاص ثم أعد المحاولة.",
                  { code: linkCode },
                ),
          );
          return;
        }
        stopLinkPoll();
        setLinkWaiting(false);
        setQrOpen(false);
        setLinkCandidate(linked);
        const name =
          linked.chat?.name ||
          linked.chat?.title ||
          linked.chat?.username ||
          "";
        setStatus(
          name
            ? t("تمت الموافقة من {name}. أكد الربط داخل التطبيق.", { name })
            : t("تمت الموافقة. أكد الربط داخل التطبيق."),
        );
      } else if (kind === "discover") {
        await ensureChat();
        const found = await listTelegramBackups({
          workerUrl,
          deviceToken,
          kind: "database",
        });
        setRemoteBackups(found);
        const latest = found[found.length - 1];
        if (latest) {
          setSelectedBackupId(String(latest.messageId));
          setDbFileId(latest.fileId || "");
          setDbFileName(latest.fileName || "");
          setDbUploadedAt(latest.date || "");
          setDbMessageId(latest.messageId || "");
          onSave({
            ...values(),
            telegramLastFileId: latest.fileId || "",
            telegramLastFileName: latest.fileName || "",
            telegramLastUploadedAt: latest.date || "",
            telegramLastDbFileId: latest.fileId || "",
            telegramLastDbFileName: latest.fileName || "",
            telegramLastDbUploadedAt: latest.date || "",
            telegramLastDbMessageId: latest.messageId || "",
          });
        }
        setStatus(
          found.length
            ? t("تم اكتشاف {n} نسخة احتياطية.", { n: found.length })
            : t("لم يتم العثور على نسخ احتياطية في المحادثة."),
        );
      } else if (kind === "upload-db") {
        if (!lockConfig)
          throw new Error(
            t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل إنشاء نسخة سحابية."),
          );
        if (!requestLockSecret)
          throw new Error(t("أدخل رمز PIN لتشفير النسخة الاحتياطية."));
        const pin = await requestLockSecret(
          t("تشفير النسخة الاحتياطية"),
          t(
            "أدخل رمز PIN لتشفير النسخة قبل رفعها. لن تتمكن من استعادتها على جهاز آخر بدون هذا الرمز.",
          ),
        );
        if (!pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
        if (!(await confirmOldBackupDeletion(dbMessageId))) return;
        const id = await ensureChat();
        const telegramRevision =
          Number(state?.settings?.sync?.telegramRevision || cloud.telegramRevision) ||
          0;
        const nextTelegramRevision = telegramRevision + 1;
        const result = await uploadTelegramBackup(state, {
          workerUrl,
          deviceToken,
          appVersion: appVersion(),
          dialogTitle: t("قاعدة بيانات دفتر الديون"),
          pin,
          deviceId: String(state?.settings?.sync?.deviceId || ""),
          revision: nextTelegramRevision,
          baseRevision: telegramRevision,
        });
        const document = result?.document || {};
        const uploadedAt = new Date().toISOString();
        const fileId = String(document.file_id || "");
        const fileName = String(document.file_name || "");
        const messageId = String(result?.message_id || "");
        const previous = dbMessageId;
        const nextHistory = mergeTelegramFileHistory(
          fileHistory,
          [
            {
              messageId,
              kind: "database",
              chatId: id,
              fileId,
              fileName,
              date: uploadedAt,
            },
          ],
          deleteOld && previous && previous !== messageId ? [previous] : [],
        );
        setRemoteBackups((current) =>
          mergeTelegramFileHistory(current, [
            {
              messageId,
              kind: "database",
              chatId: id,
              fileId,
              fileName,
              date: uploadedAt,
            },
          ]),
        );
        setSelectedBackupId(messageId);
        setDbFileId(fileId);
        setDbFileName(fileName);
        setDbUploadedAt(uploadedAt);
        setDbMessageId(messageId);
        setFileHistory(nextHistory);
        onSave({
          ...values(),
          telegramChatId: id,
          telegramLastFileId: fileId,
          telegramLastFileName: fileName,
          telegramLastUploadedAt: uploadedAt,
          telegramLastDbFileId: fileId,
          telegramLastDbFileName: fileName,
          telegramLastDbUploadedAt: uploadedAt,
          telegramLastDbMessageId: messageId,
          telegramFileHistory: nextHistory,
          telegramBackupProof: "",
          telegramRevision: nextTelegramRevision,
        });
        if (deleteOld && previous && previous !== messageId)
          deleteTelegramMessage({
            workerUrl,
            deviceToken,
            messageId: previous,
          }).catch(() => {});
        setStatus(t("تم رفع قاعدة البيانات إلى محادثة تيليجرام."));
      } else if (kind === "upload-stats") {
        if (!lockConfig)
          throw new Error(
            t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل إنشاء نسخة سحابية."),
          );
        if (!(await confirmOldBackupDeletion(statsMessageId))) return;
        const id = await ensureChat();
        const result = await uploadTelegramStats(state, {
          workerUrl,
          deviceToken,
          appVersion: appVersion(),
          dialogTitle: t("إحصائيات دفتر الديون"),
        });
        const document = result?.document || {};
        const uploadedAt = new Date().toISOString();
        const fileId = String(document.file_id || "");
        const fileName = String(document.file_name || "");
        const messageId = String(result?.message_id || "");
        const previous = statsMessageId;
        const snapshot = result?.stats || null;
        const nextHistory = mergeTelegramFileHistory(
          fileHistory,
          [
            {
              messageId,
              kind: "stats",
              chatId: id,
              fileId,
              fileName,
              date: uploadedAt,
            },
          ],
          deleteOld && previous && previous !== messageId ? [previous] : [],
        );
        setStatsFileId(fileId);
        setStatsFileName(fileName);
        setStatsUploadedAt(uploadedAt);
        setStatsMessageId(messageId);
        setFileHistory(nextHistory);
        if (snapshot) setStats(snapshot);
        onSave({
          ...values(),
          telegramChatId: id,
          telegramLastStatsFileId: fileId,
          telegramLastStatsFileName: fileName,
          telegramLastStatsUploadedAt: uploadedAt,
          telegramLastStatsMessageId: messageId,
          telegramFileHistory: nextHistory,
          telegramStats: snapshot || stats,
        });
        if (deleteOld && previous && previous !== messageId)
          deleteTelegramMessage({
            workerUrl,
            deviceToken,
            messageId: previous,
          }).catch(() => {});
        setStatus(t("تم رفع الإحصائيات إلى محادثة تيليجرام."));
      } else if (kind === "restore-db") {
        if (!onRestore) throw new Error("استعادة النسخ غير متاحة الآن.");
        if (!lockConfig)
          throw new Error(
            t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل مزامنة النسخة."),
          );
        if (!selectedBackup)
          throw new Error(t("اختر نسخة احتياطية من القائمة أولًا."));
        if (!selectedBackup.fileId)
          throw new Error(
            t("هذه النسخة لا تحتوي معرف ملف. أعد اكتشاف النسخ ثم حاول."),
          );
        if (!/^\d{4,8}$/.test(syncPassword))
          throw new Error(t("أدخل رمز PIN الخاص بالنسخة السحابية."));
        await ensureChat();
        const result = await downloadTelegramBackup({
          workerUrl,
          deviceToken,
          messageId: selectedBackup.messageId,
          fileId: selectedBackup.fileId,
          fileName: selectedBackup.fileName,
          pin: syncPassword,
        });
        if (!result.encrypted) {
          const backupProof =
            selectedBackup.proof || backupProofFromLock(lockConfig);
          if (!backupProof)
            throw new Error(
              t("هذه نسخة قديمة غير مشفرة. أعد رفع نسخة جديدة لتأمينها."),
            );
          const passwordOk = await verifyBackupPassword(
            syncPassword,
            backupProof,
          );
          if (!passwordOk) {
            setSyncPassword("");
            throw new Error(t("كلمة السر غير صحيحة. لم تتم المزامنة."));
          }
          const storedProof =
            result?.state?.settings?.cloud?.telegramBackupProof || null;
          if (
            selectedBackup.proof &&
            (!storedProof ||
              String(storedProof.hash || "") !==
                String(selectedBackup.proof.hash))
          ) {
            setSyncPassword("");
            throw new Error(
              t("النسخة المحددة لا تحتوي قفلًا مطابقًا. اختر نسخة أخرى."),
            );
          }
        }
        const restored = await onRestore({ ...result, verified: true });
        if (restored) {
          setSyncPassword("");
          setStatus(t("تم استعادة قاعدة البيانات من تيليجرام."));
        }
      } else if (kind === "restore-stats") {
        if (!lockConfig)
          throw new Error(
            t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل مزامنة النسخة."),
          );
        const id = await ensureChat();
        const result = await downloadTelegramStats({
          workerUrl,
          deviceToken,
          messageId: statsMessageId,
          fileId: statsFileId,
          fileName: statsFileName,
        });
        setStats(result.stats);
        onSave({
          ...values(),
          telegramChatId: id,
          telegramLastStatsFileId: result.fileId,
          telegramLastStatsFileName: result.name,
          telegramLastStatsUploadedAt: new Date().toISOString(),
          telegramStats: result.stats,
        });
        showAlert(t("تم استعادة الإحصائيات"), statsSummary(result.stats, t));
        setStatus(t("تم استعادة الإحصائيات من تيليجرام."));
      } else if (kind === "sync-now") {
        if (!onSyncNow) throw new Error("المزامنة التلقائية غير متاحة الآن.");
        if (!lockConfig)
          throw new Error(
            t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل المزامنة السحابية."),
          );
        if (!requestLockSecret)
          throw new Error(t("أدخل رمز PIN لتشفير النسخة الاحتياطية."));
        const pin = await requestLockSecret(
          t("تشفير النسخة الاحتياطية"),
          t("أدخل رمز PIN لتشفير النسخة قبل مزامنتها."),
        );
        if (!pin) throw new Error(t("تم إلغاء إدخال رمز PIN."));
        const result = await onSyncNow(pin);
        if (result?.db) {
          setDbFileId(String(result.db.fileId || ""));
          setDbFileName(String(result.db.fileName || ""));
          setDbUploadedAt(String(result.uploadedAt || ""));
          setDbMessageId(String(result.db.messageId || ""));
        }
        if (result?.stats) {
          setStatsFileId(String(result.stats.fileId || ""));
          setStatsFileName(String(result.stats.fileName || ""));
          setStatsUploadedAt(String(result.uploadedAt || ""));
          setStatsMessageId(String(result.stats.messageId || ""));
          if (result.stats.snapshot) setStats(result.stats.snapshot);
        }
        setLastAutoSyncAt(String(result?.uploadedAt || ""));
        if (Array.isArray(result?.history)) setFileHistory(result.history);
        setStatus(
          t("تمت مزامنة تيليجرام الآن: {date}", {
            date: new Date(result?.uploadedAt || Date.now()).toLocaleString(
              lang === "en" ? "en" : "ar",
            ),
          }),
        );
      } else if (kind === "cleanup") {
        if (!lockConfig)
          throw new Error(
            t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل مزامنة النسخة."),
          );
        if (!deviceToken.trim()) throw new Error("اربط محادثة تيليجرام أولًا");
        showAlert(
          t("حذف الملفات القديمة"),
          t(
            "سيتم حذف نسخ قاعدة البيانات والإحصائيات القديمة من المحادثة، مع الاحتفاظ بأحدث ملف من كل نوع. هل تريد المتابعة؟",
          ),
          [
            { text: t("إلغاء"), style: "cancel" },
            {
              text: t("حذف"),
              style: "destructive",
              onPress: async () => {
                if (cleanupRef.current) return;
                cleanupRef.current = true;
                setBusy("cleanup");
                try {
                  const result = await cleanupTelegramFiles({
                    workerUrl,
                    deviceToken,
                    history: fileHistory,
                  });
                  const keptDb = result.kept?.database;
                  const keptStats = result.kept?.stats;
                  const dateOf = (document) => {
                    const value = document?.date;
                    if (!value) return "";
                    const numeric = Number(value);
                    const date = Number.isFinite(numeric)
                      ? new Date(numeric * 1000)
                      : new Date(value);
                    return Number.isNaN(date.getTime())
                      ? ""
                      : date.toISOString();
                  };
                  const dbDate = dateOf(keptDb);
                  const statsDate = dateOf(keptStats);
                  setDbFileId(String(keptDb?.fileId || ""));
                  setDbFileName(String(keptDb?.fileName || ""));
                  setDbUploadedAt(dbDate);
                  setDbMessageId(String(keptDb?.messageId || ""));
                  setStatsFileId(String(keptStats?.fileId || ""));
                  setStatsFileName(String(keptStats?.fileName || ""));
                  setStatsUploadedAt(statsDate);
                  setStatsMessageId(String(keptStats?.messageId || ""));
                  if (!keptStats) setStats(null);
                  const nextHistory = Array.isArray(result.history)
                    ? result.history
                    : fileHistory;
                  setFileHistory(nextHistory);
                  onSave({
                    ...values(),
                    telegramLastFileId: String(keptDb?.fileId || ""),
                    telegramLastFileName: String(keptDb?.fileName || ""),
                    telegramLastUploadedAt: dbDate,
                    telegramLastDbFileId: String(keptDb?.fileId || ""),
                    telegramLastDbFileName: String(keptDb?.fileName || ""),
                    telegramLastDbUploadedAt: dbDate,
                    telegramLastDbMessageId: String(keptDb?.messageId || ""),
                    telegramLastStatsFileId: String(keptStats?.fileId || ""),
                    telegramLastStatsFileName: String(
                      keptStats?.fileName || "",
                    ),
                    telegramLastStatsUploadedAt: statsDate,
                    telegramLastStatsMessageId: String(
                      keptStats?.messageId || "",
                    ),
                    telegramFileHistory: nextHistory,
                    telegramStats: keptStats ? stats : null,
                  });
                  setStatus(
                    t("تم حذف {n} ملفًا قديمًا من المحادثة.", {
                      n: result.deleted,
                    }),
                  );
                } catch (error) {
                  showAlert(
                    t("تعذّر حذف الملفات القديمة"),
                    translateError(lang, error),
                  );
                } finally {
                  cleanupRef.current = false;
                  setBusy("");
                }
              },
            },
          ],
        );
      } else if (kind === "unlink") {
        if (!lockConfig)
          throw new Error(
            t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل مزامنة النسخة."),
          );
        try {
          await unlinkTelegramWorker({ workerUrl, deviceToken });
        } catch (error) {
          if (error?.status !== 401) throw error;
        }
        setDeviceToken("");
        setTelegram("");
        setBotName("");
        setLinkCode("");
        setLinkSecret("");
        setLinkPendingName("");
        setLinkCandidate(null);
        setBotLink("");
        setMiniAppLink("");
        setQrOpen(false);
        setChatId("");
        setChatUserId("");
        setChatAvatar("");
        updateChatTitle("");
        setChatPhotoPath("");
        setRemoteBackups([]);
        setSelectedBackupId("");
        setSyncPassword("");
        setDbFileId("");
        setDbFileName("");
        setDbUploadedAt("");
        setStatsFileId("");
        setStatsFileName("");
        setStatsUploadedAt("");
        setDbMessageId("");
        setStatsMessageId("");
        setFileHistory([]);
        setStats(null);
        setLastAutoSyncAt("");
        onSave({
          ...values(),
          telegram: "",
          telegramDeviceToken: "",
          telegramChatId: "",
          telegramChatTitle: "",
          telegramChatUserId: "",
          telegramChatAvatar: "",
          telegramChatPhotoPath: "",
          telegramBackupProof: null,
          telegramLastFileId: "",
          telegramLastFileName: "",
          telegramLastUploadedAt: "",
          telegramLastDbFileId: "",
          telegramLastDbFileName: "",
          telegramLastDbUploadedAt: "",
          telegramLastDbMessageId: "",
          telegramLastStatsFileId: "",
          telegramLastStatsFileName: "",
          telegramLastStatsUploadedAt: "",
          telegramLastStatsMessageId: "",
          telegramLastAutoSyncAt: "",
          telegramFileHistory: [],
          telegramStats: null,
        });
        setStatus(t("تم إلغاء ربط المحادثة. يمكنك ربط محادثة أخرى."));
      }
    } catch (error) {
      showAlert(t("تعذّر النسخ السحابي"), translateError(lang, error));
    } finally {
      if (!isCleanup) {
        busyRef.current = false;
        setBusy("");
      }
    }
  };
  const deleteSelectedBackup = () => {
    const entry = selectedBackup;
    if (!entry || busyRef.current || cleanupRef.current) return;
    if (!deviceToken.trim()) {
      showAlert(t("تعذّر حذف النسخة"), t("اربط محادثة تيليجرام أولًا."));
      return;
    }
    const messageId = String(entry.messageId);
    const lastBackup = databaseBackups.length <= 1;
    showAlert(
      t("حذف النسخة"),
      [
        t("سيتم حذف النسخة {name} من تيليجرام نهائيًا. هل تريد المتابعة؟", {
          name: entry.fileName || t("نسخة احتياطية"),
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
            busyRef.current = true;
            setBusy(`delete:${messageId}`);
            setStatus("");
            try {
              await deleteTelegramMessage({
                workerUrl,
                deviceToken,
                messageId,
              });
              const nextHistory = mergeTelegramFileHistory(
                fileHistory,
                [],
                [messageId],
              );
              const nextRemote = remoteBackups.filter(
                (item) => String(item.messageId) !== messageId,
              );
              const remaining = mergeTelegramFileHistory(
                nextHistory,
                nextRemote,
              );
              const latest =
                remaining
                  .filter((item) => item.kind === "database")
                  .sort(
                    (left, right) =>
                      backupTimestamp(left.date) - backupTimestamp(right.date),
                  )
                  .pop() || null;
              const deletingCurrent = String(dbMessageId) === messageId;
              setFileHistory(nextHistory);
              setRemoteBackups(nextRemote);
              setSelectedBackupId(latest ? String(latest.messageId) : "");
              if (deletingCurrent) {
                setDbFileId(latest?.fileId || "");
                setDbFileName(latest?.fileName || "");
                setDbUploadedAt(latest?.date || "");
                setDbMessageId(latest?.messageId || "");
              }
              onSave({
                ...values(),
                telegramFileHistory: nextHistory,
                ...(deletingCurrent
                  ? {
                      telegramLastFileId: latest?.fileId || "",
                      telegramLastFileName: latest?.fileName || "",
                      telegramLastUploadedAt: latest?.date || "",
                      telegramLastDbFileId: latest?.fileId || "",
                      telegramLastDbFileName: latest?.fileName || "",
                      telegramLastDbUploadedAt: latest?.date || "",
                      telegramLastDbMessageId: latest?.messageId || "",
                    }
                  : null),
              });
              setStatus(t("تم حذف النسخة من السحابة."));
            } catch (error) {
              showAlert(t("تعذّر حذف النسخة"), translateError(lang, error));
            } finally {
              busyRef.current = false;
              setBusy("");
            }
          },
        },
      ],
    );
  };
  const linkLabel =
    busy === "link"
      ? t("جارٍ…")
      : linkCode
        ? t("تأكيد الربط")
        : deviceToken.trim()
          ? t("إعادة الربط")
          : t("ربط المحادثة");
  const panelStyle = {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.bd,
    backgroundColor: C.bg,
  };
  return (
    <Card>
      <Row s={{ alignItems: "center" }}>
        <M
          t={t(
            "اربط محادثتك الخاصة لرفع نسخة كاملة مشفرة وإحصاءات البوت. هذه نسخة دورية وليست مزامنة لحظية، وتحتاج ربط المحادثة.",
          )}
          s={{ flex: 1, fontSize: 11 }}
        />
        {!!deviceToken && (
          <Text style={{ color: G, fontWeight: "700", fontSize: 11 }}>
            {t("متصل")}
          </Text>
        )}
      </Row>

      {!!deviceToken && (
        <>
          <View style={panelStyle}>
            <CloudProfile
              name={profileName}
              subtitle={profileSubtitle || t("تيليجرام · متصل")}
              avatarUri={profileAvatar}
              size={44}
            />
          </View>
          <View style={panelStyle}>
            <Text style={{ fontWeight: "700", color: C.tx, fontSize: 12 }}>
              {t("صحة النسخة الاحتياطية")}
            </Text>
            <M
              t={
                backupHealth.uploaded
                  ? t("آخر نسخة قاعدة بيانات: {name} · {date}", {
                      name: dbFileName || t("نسخة احتياطية"),
                      date: new Date(backupHealth.uploaded).toLocaleString(
                        lang === "en" ? "en" : "ar",
                      ),
                    })
                  : t("لم تُرفع نسخة قاعدة بيانات بعد.")
              }
              s={{ marginTop: 5, fontSize: 11 }}
            />
            <M
              t={t(
                "السجلات المحلية: {contacts} عميل · {debts} دين · {pays} دفعة",
                {
                  contacts: backupHealth.counts.contacts,
                  debts: backupHealth.counts.debts,
                  pays: backupHealth.counts.pays,
                },
              )}
              s={{ marginTop: 4, fontSize: 10, color: C.mut }}
            />
            {!!backupHealth.stale && (
              <M
                t={
                  backupHealth.ageDays == null
                    ? t("لا توجد نسخة سحابية بعد. ارفع نسخة الآن.")
                    : t(
                        "النسخة أقدم من 7 أيام ({days} يوم). ارفع نسخة جديدة لتحديث الميني أب.",
                        { days: backupHealth.ageDays },
                      )
                }
                s={{ marginTop: 5, fontSize: 10, color: C.danger, fontWeight: "700" }}
              />
            )}
          </View>
        </>
      )}
      {!lockConfig && (
        <M
          t={t(
            "قفل التطبيق مطلوب للنسخ والمزامنة السحابية. فعّله من الأمان والقفل أولًا.",
          )}
          s={{ color: C.danger, fontWeight: "700", fontSize: 11 }}
        />
      )}

      <ButtonRow style={{ marginTop: 10 }}>
        <ActionButton
          label={linkLabel}
          variant="success"
          onPress={() => {
            setOpenPanel("link");
            run("link");
          }}
          disabled={!!busy}
        />
        <ActionButton
          label={openPanel === "link" ? t("إغلاق") : t("خيارات الربط")}
          variant="secondary"
          onPress={() => togglePanel("link")}
          disabled={!!busy}
        />
      </ButtonRow>

      {openPanel === "link" && (
        <View style={panelStyle}>
          <M
            t={t(
              "اضغط «ربط المحادثة» ليظهر رمز QR. امسحه من جهاز آخر أو افتح تيليجرام، ثم اضغط «موافقة». لا يكتمل الربط قبل الموافقة، ولا تحتاج إلى إنشاء بوت أو نسخ أي توكن.",
            )}
            s={{ fontSize: 11 }}
          />
          {!!linkCode && (
            <>
              <M
                t={
                  linkWaiting
                    ? linkPendingName
                      ? t("بانتظار موافقة الحساب {name} داخل تيليجرام…", {
                          name: linkPendingName,
                        })
                      : t("بانتظار تأكيد الربط من تيليجرام…")
                    : t("إن لم يكتمل الربط تلقائيًا استخدم الخطة البديلة أدناه.")
                }
                s={{
                  marginTop: 8,
                  fontSize: 11,
                  color: linkWaiting ? C.pri : C.mut,
                  fontWeight: linkWaiting ? "700" : "400",
                }}
              />
              <QrCode value={miniAppLink || botLink} size={176} />
              <M
                t={t("امسح الرمز بكاميرا تيليجرام من جهاز آخر.")}
                s={{ fontSize: 10, textAlign: "center", marginTop: 4 }}
              />
              <ActionButton
                label={t("عرض نافذة QR")}
                variant="primary"
                onPress={() => setQrOpen(true)}
                disabled={!!busy}
                style={{ marginTop: 8 }}
              />
              {!qrCameraDisabled && (
                <ActionButton
                  label={t("مسح رمز QR بالكاميرا")}
                  variant="secondary"
                  onPress={() => setScannerOpen(true)}
                  disabled={!!busy}
                  style={{ marginTop: 8 }}
                />
              )}
              {qrCameraDisabled && (
                <M
                  t={t(
                    "مسح QR بالكاميرا معطّل في النسخة التجريبية لنظام macOS. استخدم رمز QR أو أمر الربط.",
                  )}
                  s={{ fontSize: 10, marginTop: 8 }}
                />
              )}
              <CopyCode
                value={`/start ${linkCode}`}
                t={t}
                label={t("أمر الربط الاحتياطي (اضغط للنسخ):")}
                hint={t(
                  "افتح البوت من حسابك الخاص وأرسل الأمر ثم اضغط «تأكيد الربط».",
                )}
                style={{ marginTop: 8 }}
              />
              {!!miniAppLink && (
                <CopyCode
                  value={miniAppLink}
                  t={t}
                  label={t("رابط الربط السريع (اضغط للنسخ):")}
                  style={{ marginTop: 8 }}
                  compact
                />
              )}
            </>
          )}
          <ButtonRow style={{ marginTop: 8 }}>
            <ActionButton
              label={t("فتح تيليجرام")}
              variant="success"
              onPress={() =>
                Linking.openURL(miniAppLink || botLink || "").catch(() => {})
              }
              disabled={!!busy || !(miniAppLink || botLink)}
            />
            <ActionButton
              label={busy === "test" ? t("جارٍ…") : t("اختبار الاتصال")}
              variant="primary"
              onPress={() => run("test")}
              disabled={!!busy || !deviceToken.trim()}
            />
          </ButtonRow>
          <ButtonRow style={{ marginTop: 8 }}>
            <ActionButton
              label={busy === "new-link" ? t("جارٍ…") : t("كود جديد")}
              variant="secondary"
              onPress={() => run("new-link")}
              disabled={!!busy}
            />
          </ButtonRow>
          {!!botName && (
            <M t={t("البوت: {name}", { name: botName })} s={{ marginTop: 6 }} />
          )}
        </View>
      )}

      {!!deviceToken && (
        <>
          <ButtonRow style={{ marginTop: 8 }}>
            <ActionButton
              label={openPanel === "backup" ? t("إغلاق") : t("النسخ الاحتياطي")}
              variant={openPanel === "backup" ? "primary" : "secondary"}
              onPress={() => togglePanel("backup")}
              disabled={!!busy}
            />
            <ActionButton
              label={openPanel === "sync" ? t("إغلاق") : t("المزامنة")}
              variant={openPanel === "sync" ? "primary" : "secondary"}
              onPress={() => togglePanel("sync")}
              disabled={!!busy}
            />
          </ButtonRow>

          {openPanel === "backup" && (
            <View style={panelStyle}>
              <Row s={{ gap: 6, alignItems: "center" }}>
                <Icon name="lock" size={14} color={C.pri} />
                <Text style={{ fontWeight: "700", color: C.tx }}>
                  {t("النسخ والاستعادة")}
                </Text>
              </Row>
              <M
                t={t(
                  "كل زر يرفع ملفًا منفصلًا: قاعدة البيانات الكاملة، أو الإحصائيات المجمعة فقط. الاستعادة تستخدم آخر ملف من النوع المحدد.",
                )}
                s={{ fontSize: 10, marginTop: 6, color: C.mut }}
              />
              <Row s={{ marginTop: 6, gap: 6, alignItems: "flex-start" }}>
                <Icon
                  name="lock"
                  size={12}
                  color={C.pri}
                  style={{ marginTop: 2 }}
                />
                <M
                  t={t(
                    "نسخة قاعدة البيانات تُشفّر بـPIN قبل الرفع. احتفظ بالرمز للاستعادة على جهاز آخر.",
                  )}
                  s={{ flex: 1, fontSize: 10, color: C.pri }}
                />
              </Row>
              <ButtonRow style={{ marginTop: 8 }}>
                <ActionButton
                  label={busy === "upload-db" ? t("جارٍ…") : t("نسخ قاعدة البيانات")}
                  variant="success"
                  onPress={() => run("upload-db")}
                  disabled={!!busy || !lockConfig}
                />
                <ActionButton
                  label={busy === "upload-stats" ? t("جارٍ…") : t("نسخ الإحصائيات")}
                  variant="success"
                  onPress={() => run("upload-stats")}
                  disabled={!!busy || !lockConfig}
                />
              </ButtonRow>
              <ButtonRow style={{ marginTop: 8 }}>
                <ActionButton
                  label={busy === "share" ? t("جارٍ…") : t("مشاركة نسخة")}
                  variant="secondary"
                  onPress={() => run("share")}
                  disabled={!!busy}
                />
                <ActionButton
                  label={busy === "discover" ? t("جارٍ…") : t("اكتشاف النسخ")}
                  variant="secondary"
                  onPress={() => run("discover")}
                  disabled={!!busy}
                />
              </ButtonRow>
              <M
                t={t(
                  "المشاركة اليدوية تصدّر ملفًا غير مشفر. شاركه فقط مع جهة موثوقة.",
                )}
                s={{ marginTop: 4, fontSize: 10, color: C.mut }}
              />
              <View style={{ ...panelStyle, marginTop: 10 }}>
                <Text style={{ fontWeight: "700", color: C.tx }}>
                  {t("النسخ السحابية المكتشفة")}
                </Text>
                <M
                  t={t(
                    "اختر النسخة التي تريد مزامنتها، ثم أدخل رمز PIN الخاص بها قبل الاستعادة.",
                  )}
                  s={{ marginVertical: 6, fontSize: 11 }}
                />
                {databaseBackups.length ? (
                  databaseBackups.map((entry) => {
                    const active =
                      String(selectedBackup?.messageId || "") ===
                      String(entry.messageId);
                    return (
                      <T
                        key={entry.messageId}
                        onPress={() =>
                          setSelectedBackupId(String(entry.messageId))
                        }
                        disabled={!!busy}
                        style={{
                          marginTop: 6,
                          padding: 8,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: active ? C.pri : C.bd,
                          backgroundColor: active ? C.soft : C.card,
                        }}
                      >
                        <Row s={{ gap: 8, alignItems: "center" }}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              numberOfLines={1}
                              style={{
                                color: C.tx,
                                fontWeight: "700",
                                fontSize: 12,
                              }}
                            >
                              {entry.fileName || t("نسخة احتياطية")}
                            </Text>
                            <M
                              t={
                                backupTimestamp(entry.date)
                                  ? new Date(
                                      backupTimestamp(entry.date),
                                    ).toLocaleString(
                                      lang === "en" ? "en" : "ar",
                                    )
                                  : t("بدون تاريخ")
                              }
                              s={{ fontSize: 10, marginTop: 2 }}
                            />
                          </View>
                          {active ? (
                            <Icon name="check" size={14} color={C.pri} />
                          ) : (
                            <View
                              style={{
                                width: 14,
                                height: 14,
                                borderRadius: 7,
                                borderWidth: 1.5,
                                borderColor: C.mut,
                              }}
                            />
                          )}
                        </Row>
                      </T>
                    );
                  })
                ) : (
                  <M
                    t={t("لم يتم اكتشاف نسخ بعد. اضغط «اكتشاف النسخ».")}
                    s={{ fontSize: 11, color: C.mut }}
                  />
                )}
                {!!selectedBackup && (
                  <>
                    <M
                      t={t("رمز PIN الخاص بالنسخة")}
                      s={{ marginTop: 8, fontSize: 11, fontWeight: "700" }}
                    />
                    <In
                      value={syncPassword}
                      onChangeText={(value) =>
                        setSyncPassword(
                          String(value || "")
                            .replace(/\D/g, "")
                            .slice(0, 8),
                        )
                      }
                      placeholder={t("رمز PIN")}
                      secureTextEntry
                      keyboardType="number-pad"
                      editable={!busy}
                    />
                    <M
                      t={t(
                        "النسخ الجديدة مشفرة برمز PIN. النسخ القديمة غير المشفرة تُتحقق مقابل قفل التطبيق الحالي.",
                      )}
                      s={{ marginTop: 4, fontSize: 10, color: C.mut }}
                    />
                  </>
                )}
              </View>
              <ButtonRow style={{ marginTop: 8 }}>
                <ActionButton
                  label={
                    busy === "restore-db"
                      ? t("جارٍ…")
                      : t("مزامنة واستعادة النسخة المختارة")
                  }
                  variant="primary"
                  onPress={() => run("restore-db")}
                  disabled={!!busy || !lockConfig || !selectedBackup}
                />
                <ActionButton
                  label={
                    busy === "restore-stats"
                      ? t("جارٍ…")
                      : t("استعادة الإحصائيات")
                  }
                  variant="primary"
                  onPress={() => run("restore-stats")}
                  disabled={!!busy || !lockConfig}
                />
                <ActionButton
                  label={
                    selectedBackup &&
                    busy === `delete:${selectedBackup.messageId}`
                      ? t("جارٍ…")
                      : t("حذف النسخة المختارة")
                  }
                  variant="danger"
                  onPress={deleteSelectedBackup}
                  disabled={!!busy || !selectedBackup}
                />
              </ButtonRow>
              {!!(stats && stats.totals && stats.counts) && (
                <View style={{ ...panelStyle, marginTop: 10 }}>
                  <Text
                    style={{ fontWeight: "700", color: C.tx, fontSize: 12 }}
                  >
                    {t("ملخص الإحصائيات")}
                  </Text>
                  <M
                    t={statsSummary(stats, t)}
                    s={{ marginTop: 4, fontSize: 11 }}
                  />
                </View>
              )}
            </View>
          )}

          {openPanel === "sync" && (
            <View style={panelStyle}>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("المزامنة التلقائية")}
              </Text>
              <M
                t={t(
                  "عند تفعيلها تُرفع قاعدة البيانات والإحصائيات مرة واحدة يوميًا كحد أقصى. المزامنة اليدوية متاحة في أي وقت.",
                )}
                s={{ marginVertical: 6, fontSize: 11 }}
              />
              <M
                t={t(
                  "كل عملية مزامنة ترفع نسخة كاملة مشفّرة من قاعدة البيانات والإحصاءات، وليست فروقات. هذا مطلوب ليعمل الميني أب والاستعادة.",
                )}
                s={{ marginVertical: 4, fontSize: 10, color: C.mut }}
              />
              <ButtonRow>
                <ActionButton
                  label={
                    autoSync
                      ? t("المزامنة التلقائية: مفعّلة")
                      : t("المزامنة التلقائية: معطّلة")
                  }
                  variant={autoSync ? "success" : "secondary"}
                  onPress={() => {
                    const next = !autoSync;
                    if (next && !lockConfig) {
                      showAlert(
                        t("قفل التطبيق مطلوب"),
                        t(
                          "فعّل قفل التطبيق أولًا من الأمان والقفل قبل المزامنة السحابية.",
                        ),
                      );
                      return;
                    }
                    setAutoSync(next);
                    onSave({ ...values(), telegramAutoSync: next });
                  }}
                  disabled={!!busy}
                />
                <ActionButton
                  label={
                    deleteOld ? t("حذف القديم: مفعّل") : t("حذف القديم: معطّل")
                  }
                  variant={deleteOld ? "primary" : "secondary"}
                  onPress={() => {
                    const next = !deleteOld;
                    setDeleteOld(next);
                    onSave({ ...values(), telegramDeleteOld: next });
                  }}
                  disabled={!!busy}
                />
              </ButtonRow>
              <ButtonRow style={{ marginTop: 8 }}>
                <ActionButton
                  label={busy === "sync-now" ? t("جارٍ…") : t("مزامنة تيليجرام الآن")}
                  variant="primary"
                  onPress={() => run("sync-now")}
                  disabled={!!busy || !lockConfig}
                />
                <ActionButton
                  label={busy === "cleanup" ? t("جارٍ…") : t("حذف الملفات القديمة")}
                  variant="secondary"
                  onPress={() => run("cleanup")}
                  disabled={!!busy || !lockConfig}
                />
              </ButtonRow>
              {!!lastAutoSyncAt && (
                <M
                  t={t("آخر مزامنة: {date}", {
                    date: new Date(lastAutoSyncAt).toLocaleString(
                      lang === "en" ? "en" : "ar",
                    ),
                  })}
                  s={{ marginTop: 6, fontSize: 10, color: C.mut }}
                />
              )}
              {!!autoSync &&
                !!lastAutoSyncAt &&
                !canAutoSync(lastAutoSyncAt) && (
                  <M
                    t={t("تمت مزامنة اليوم. التالية بعد نحو {hours} ساعة.", {
                      hours: Math.max(
                        1,
                        Math.ceil(
                          autoSyncRemainingMs(lastAutoSyncAt) / 3600000,
                        ),
                      ),
                    })}
                    s={{ marginTop: 4, fontSize: 10, color: C.mut }}
                  />
                )}
            </View>
          )}

          <ActionButton
            label={openPanel === "account" ? t("إغلاق") : t("إدارة الحساب")}
            variant="secondary"
            onPress={() => togglePanel("account")}
            disabled={!!busy}
            style={{ marginTop: 8 }}
          />
          {openPanel === "account" && (
            <View style={panelStyle}>
              <M
                t={t(
                  "إلغاء الربط يوقف النسخ والمزامنة لهذه المحادثة، ولا يحذف الملفات الموجودة في تيليجرام.",
                )}
                s={{ fontSize: 11 }}
              />
              <ActionButton
                label={busy === "unlink" ? t("جارٍ…") : t("إلغاء الربط")}
                variant="secondary"
                onPress={() => run("unlink")}
                disabled={!!busy || !lockConfig}
                style={{ marginTop: 8 }}
              />
            </View>
          )}
        </>
      )}

      <ButtonRow style={{ marginTop: 10 }}>
        <ActionButton
          label={t("حفظ")}
          variant="primary"
          onPress={save}
          disabled={!!busy}
        />
      </ButtonRow>
      {!!status && (
        <M t={status} s={{ marginTop: 8, color: G, fontWeight: "700" }} />
      )}
      {Boolean(linkCandidate) && (
        <Sheet
          onClose={rejectLink}
          title={t("تأكيد ربط المحادثة")}
          closeLabel={t("إغلاق")}
        >
          <M
            t={t(
              "تمت الموافقة داخل تيليجرام. راجع الحساب ثم أكد الربط داخل التطبيق.",
            )}
            s={{ fontSize: 11 }}
          />
          <M
            t={t("الحساب: {name}", {
              name:
                linkCandidate?.chat?.name ||
                linkCandidate?.chat?.title ||
                linkCandidate?.chat?.username ||
                "",
            })}
            s={{ fontWeight: "700" }}
          />
          {!!linkCandidate?.chat?.username && (
            <M t={`@${linkCandidate.chat.username}`} s={{ fontSize: 11 }} />
          )}
          <ButtonRow>
            <ActionButton
              label={t("ربط الحساب")}
              variant="success"
              onPress={confirmLink}
            />
            <ActionButton
              label={t("رفض")}
              variant="secondary"
              onPress={rejectLink}
            />
          </ButtonRow>
        </Sheet>
      )}
      {qrOpen && Boolean(linkCode) && (
        <Sheet
          onClose={() => setQrOpen(false)}
          title={t("ربط تيليجرام")}
          closeLabel={t("إغلاق")}
        >
          <M
            t={t(
              "امسح رمز QR بكاميرا تيليجرام من جهاز آخر، أو افتح الرابط على هذا الجهاز. لن يكتمل الربط قبل ضغط «موافقة» داخل تيليجرام.",
            )}
            s={{ fontSize: 11 }}
          />
          <QrCode value={miniAppLink || botLink} size={196} />
          <M
            t={t("كود الربط: {code}", { code: linkCode })}
            s={{ textAlign: "center", fontWeight: "700" }}
          />
          {!!linkPendingName && (
            <M
              t={t("طلب الربط من {name} بانتظار موافقتك.", {
                name: linkPendingName,
              })}
              s={{ textAlign: "center", fontSize: 10 }}
            />
          )}
          <CopyCode
            value={`/start ${linkCode}`}
            t={t}
            label={t("أمر الربط الاحتياطي (اضغط للنسخ):")}
            compact
          />
          <ButtonRow>
            <ActionButton
              label={t("فتح تيليجرام")}
              variant="success"
              onPress={() =>
                Linking.openURL(miniAppLink || botLink || "").catch(() => {})
              }
              disabled={!(miniAppLink || botLink)}
            />
            <ActionButton
              label={t("إغلاق")}
              variant="secondary"
              onPress={() => setQrOpen(false)}
            />
          </ButtonRow>
          <ActionButton
            label={t("إلغاء طلب الربط")}
            variant="secondary"
            onPress={cancelLink}
          />
        </Sheet>
      )}
      {!qrCameraDisabled && (
        <QrScanner
          visible={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={useScannedLink}
          t={t}
        />
      )}
    </Card>
  );
};
