import React, { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import Constants from "expo-constants";
import { showAlert } from "./dialogs";
import { Btn, Card, In, M, Row } from "./components";
import { C, G, Text } from "./theme";
import {
  shareBackupFile,
  uploadTelegramBackup,
  uploadTelegramStats,
  discoverTelegramChat,
  validateTelegramToken,
  downloadTelegramBackup,
  downloadTelegramStats,
  cleanupTelegramFiles,
  deleteTelegramMessage,
} from "../cloud";
import { translateError } from "../i18n";
import { formatAmount } from "../format";
import { mergeTelegramFileHistory } from "../cloud-core";

const appVersion = () => String(Constants.expoConfig?.version || "");

const statsSummary = (stats, t) =>
  [
    t("الرصيد الصافي: {amount}", {
      amount: formatAmount(stats.totals.net, stats.currency),
    }),
    t("المتبقي لي: {amount}", {
      amount: formatAmount(stats.totals.owedToMe, stats.currency),
    }),
    t("المتبقي عليّ: {amount}", {
      amount: formatAmount(stats.totals.owedByMe, stats.currency),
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
  onSave,
  onRestore,
  onSyncNow,
  t,
  lang,
}) => {
  const cloud = settings?.cloud || {};
  const [whatsapp, setWhatsapp] = useState(String(cloud.whatsapp || ""));
  const [telegram, setTelegram] = useState(String(cloud.telegram || ""));
  const [token, setToken] = useState(String(cloud.telegramToken || ""));
  const [chatId, setChatId] = useState(String(cloud.telegramChatId || ""));
  const [chatTitle, setChatTitle] = useState(
    String(cloud.telegramChatTitle || ""),
  );
  const chatTitleRef = useRef(String(cloud.telegramChatTitle || ""));
  const updateChatTitle = (value) => {
    const next = String(value || "");
    chatTitleRef.current = next;
    setChatTitle(next);
  };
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
  const cloudTokenRef = useRef(cloud.telegramToken);
  const cloudContactRef = useRef(
    `${cloud.whatsapp || ""}\u0000${cloud.telegram || ""}`,
  );
  const cloudChatRef = useRef(
    `${cloud.telegramChatId || ""}\u0000${cloud.telegramChatTitle || ""}`,
  );
  useEffect(() => {
    const next = `${cloud.whatsapp || ""}\u0000${cloud.telegram || ""}`;
    if (cloudContactRef.current === next) return;
    cloudContactRef.current = next;
    setWhatsapp(String(cloud.whatsapp || ""));
    setTelegram(String(cloud.telegram || ""));
  }, [cloud.whatsapp, cloud.telegram]);
  useEffect(() => {
    if (cloudTokenRef.current === cloud.telegramToken) return;
    cloudTokenRef.current = cloud.telegramToken;
    setToken(String(cloud.telegramToken || ""));
  }, [cloud.telegramToken]);
  useEffect(() => {
    const next = `${cloud.telegramChatId || ""}\u0000${cloud.telegramChatTitle || ""}`;
    if (cloudChatRef.current === next) return;
    cloudChatRef.current = next;
    setChatId(String(cloud.telegramChatId || ""));
    updateChatTitle(String(cloud.telegramChatTitle || ""));
  }, [cloud.telegramChatId, cloud.telegramChatTitle]);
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
  const values = () => ({
    whatsapp: whatsapp.trim(),
    telegram: telegram.trim().replace(/^@+/, ""),
    telegramToken: token.trim(),
    telegramChatId: chatId.trim(),
    telegramChatTitle: chatTitleRef.current.trim(),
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
  });
  const save = () => {
    if (busyRef.current || cleanupRef.current) return;
    onSave(values());
    setStatus(t("تم حفظ بيانات النسخ السحابي."));
  };
  const openBotFather = async () => {
    try {
      await Linking.openURL("https://t.me/BotFather");
    } catch (error) {
      showAlert(t("تعذّر فتح تيليجرام"), translateError(lang, error));
    }
  };
  const ensureChat = async () => {
    if (chatId.trim()) return chatId.trim();
    const chat = await discoverTelegramChat(token, telegram);
    setChatId(chat.chatId);
    updateChatTitle(chat.title);
    onSave({
      ...values(),
      telegramChatId: chat.chatId,
      telegramChatTitle: chat.title,
    });
    return chat.chatId;
  };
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
        const bot = await validateTelegramToken(token);
        setBotName(bot.username ? `@${bot.username}` : bot.name);
        setStatus(
          t("تم التحقق من البوت: {name}", {
            name: bot.username ? `@${bot.username}` : bot.name,
          }),
        );
      } else if (kind === "link") {
        const bot = await validateTelegramToken(token);
        setBotName(bot.username ? `@${bot.username}` : bot.name);
        const chat = await discoverTelegramChat(token, telegram);
        setChatId(chat.chatId);
        updateChatTitle(chat.title);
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
          telegramChatId: chat.chatId,
          telegramChatTitle: chat.title,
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
        setStatus(t("تم ربط محادثة تيليجرام: {title}", { title: chat.title }));
      } else if (kind === "upload-db") {
        const id = await ensureChat();
        const result = await uploadTelegramBackup(state, {
          token,
          chatId: id,
          dialogTitle: t("قاعدة بيانات دفتر الديون"),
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
        });
        if (deleteOld && previous && previous !== messageId)
          deleteTelegramMessage({
            token,
            chatId: id,
            messageId: previous,
          }).catch(() => {});
        setStatus(t("تم رفع قاعدة البيانات إلى محادثة تيليجرام."));
      } else if (kind === "upload-stats") {
        const id = await ensureChat();
        const result = await uploadTelegramStats(state, {
          token,
          chatId: id,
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
            token,
            chatId: id,
            messageId: previous,
          }).catch(() => {});
        setStatus(t("تم رفع الإحصائيات إلى محادثة تيليجرام."));
      } else if (kind === "restore-db") {
        if (!onRestore) throw new Error("استعادة النسخ غير متاحة الآن.");
        const id = await ensureChat();
        const result = await downloadTelegramBackup({
          token,
          chatId: id,
          fileId: dbFileId,
          fileName: dbFileName,
        });
        const restored = await onRestore(result);
        if (restored)
          setStatus(t("تم استعادة قاعدة البيانات من تيليجرام."));
      } else if (kind === "restore-stats") {
        const id = await ensureChat();
        const result = await downloadTelegramStats({
          token,
          chatId: id,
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
        const result = await onSyncNow();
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
        if (!chatId.trim()) throw new Error("اربط محادثة تيليجرام أولًا");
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
                    token,
                    chatId: chatId.trim(),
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
        setChatId("");
        updateChatTitle("");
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
          telegramChatId: "",
          telegramChatTitle: "",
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
  return (
    <>
      <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>
        {t("الاتصال والمحادثة")}
      </Text>
      <M
        t={t(
          "احفظ رقم واتساب ومعرف تيليجرام لاستخدام محادثتك الخاصة كنسخة احتياطية. واتساب لا يسمح بالرفع التلقائي من تطبيق شخصي، لذلك يفتح زر المشاركة محادثتك لاختيارها.",
        )}
        s={{ marginVertical: 6 }}
      />

      <M t={t("رقم واتساب الخاص (اختياري)")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("مثال: +249912345678")}
        value={whatsapp}
        onChangeText={setWhatsapp}
        keyboardType="phone-pad"
        editable={!busy}
      />
      <M
        t={t("تيليجرام: 1) أنشئ بوتًا من BotFather ثم انسخ التوكن.")}
        s={{ marginTop: 4, fontWeight: "700", color: C.tx }}
      />
      <Btn
        t={t("فتح BotFather")}
        c={C.mut}
        on={openBotFather}
        s={{ marginVertical: 6 }}
      />
      <M t={t("توكن بوت تيليجرام")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("التوكن من BotFather")}
        value={token}
        onChangeText={setToken}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
      />
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={busy === "test" ? t("جارٍ…") : t("اختبار التوكن")}
          c={C.pri}
          on={() => run("test")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "link" ? t("جارٍ…") : t("ربط المحادثة")}
          c={G}
          on={() => run("link")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
      </Row>
      {!!botName && (
        <M t={t("البوت: {name}", { name: botName })} s={{ marginTop: 6 }} />
      )}

      <M
        t={t(
          "2) أرسل /start إلى البوت من حسابك، ثم اضغط ربط المحادثة. يمكنك ترك معرف تيليجرام فارغًا لاختيار أحدث محادثة خاصة.",
        )}
        s={{ marginTop: 10, color: C.mut, fontSize: 11 }}
      />
      <M t={t("معرف تيليجرام بدون @ (اختياري)")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("مثال: username")}
        value={telegram}
        onChangeText={setTelegram}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
      />
      <M t={t("معرف محادثة تيليجرام")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("يُكتشف تلقائيًا بعد ربط المحادثة")}
        value={chatId}
        onChangeText={setChatId}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
      />
      {!!chatId && (
        <M
          t={t("محادثة مرتبطة: {title}", {
            title: chatTitle || chatId,
          })}
          s={{ marginTop: 4, color: G, fontWeight: "700", fontSize: 11 }}
        />
      )}
      {!!dbUploadedAt && (
        <M
          t={t("آخر قاعدة بيانات مرفوعة: {name} · {date}", {
            name: dbFileName || t("قاعدة بيانات"),
            date: new Date(dbUploadedAt).toLocaleString(
              lang === "en" ? "en" : "ar",
            ),
          })}
          s={{ marginTop: 4, color: C.mut, fontSize: 11 }}
        />
      )}
      {!!statsUploadedAt && (
        <M
          t={t("آخر إحصائيات مرفوعة: {name} · {date}", {
            name: statsFileName || t("إحصائيات"),
            date: new Date(statsUploadedAt).toLocaleString(
              lang === "en" ? "en" : "ar",
            ),
          })}
          s={{ marginTop: 2, color: C.mut, fontSize: 11 }}
        />
      )}
      {!!(stats && stats.totals && stats.counts) && (
        <View
          style={{
            marginTop: 8,
            padding: 10,
            borderRadius: 10,
            backgroundColor: C.bg,
            borderWidth: 1,
            borderColor: C.bd,
          }}
        >
          <Text style={{ fontWeight: "700", color: C.tx, fontSize: 12 }}>
            {t("ملخص الإحصائيات")}
          </Text>
          <M t={statsSummary(stats, t)} s={{ marginTop: 4, fontSize: 11 }} />
        </View>
      )}
      </Card>
      <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>
        {t("النسخ والاستعادة")}
      </Text>
      <M
        t={t(
          "كل زر يرفع ملفًا منفصلًا: قاعدة البيانات الكاملة، أو الإحصائيات المجمعة فقط. الاستعادة تستخدم آخر ملف من النوع المحدد.",
        )}
        s={{ fontSize: 10, marginTop: 8, color: C.mut }}
      />
      <View
        style={{
          marginTop: 10,
          padding: 10,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.bg,
        }}
      >
        <Text style={{ fontWeight: "700", color: C.tx }}>
          {t("المزامنة التلقائية")}
        </Text>
        <M
          t={t(
            "عند تفعيلها تُرفع قاعدة البيانات والإحصائيات بعد كل تغيير مع تأخير بسيط.",
          )}
          s={{ marginVertical: 6, fontSize: 11 }}
        />
        <Row s={{ gap: 8 }}>
          <Btn
            t={
              autoSync
                ? t("المزامنة التلقائية: مفعّلة")
                : t("المزامنة التلقائية: معطّلة")
            }
            c={autoSync ? G : C.mut}
            on={() => {
              const next = !autoSync;
              setAutoSync(next);
              onSave({ ...values(), telegramAutoSync: next });
            }}
            disabled={!!busy}
            s={{ flex: 1 }}
          />
          <Btn
            t={
              deleteOld
                ? t("حذف القديم: مفعّل")
                : t("حذف القديم: معطّل")
            }
            c={deleteOld ? C.pri : C.mut}
            on={() => {
              const next = !deleteOld;
              setDeleteOld(next);
              onSave({ ...values(), telegramDeleteOld: next });
            }}
            disabled={!!busy}
            s={{ flex: 1 }}
          />
        </Row>
        <Row s={{ gap: 8, marginTop: 8 }}>
          <Btn
            t={busy === "sync-now" ? t("جارٍ…") : t("مزامنة تيليجرام الآن")}
            c={C.pri}
            on={() => run("sync-now")}
            disabled={!!busy}
            s={{ flex: 1 }}
          />
          <Btn
            t={busy === "cleanup" ? t("جارٍ…") : t("حذف الملفات القديمة")}
            c={C.mut}
            on={() => run("cleanup")}
            disabled={!!busy}
            s={{ flex: 1 }}
          />
        </Row>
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
      </View>
      <M
        t={t("يبقى توكن البوت على جهازك ويُستبعد من ملف النسخة المشترك.")}
        s={{ fontSize: 10, marginTop: 4, marginBottom: 8, color: C.mut }}
      />
      <Row s={{ gap: 8 }}>
        <Btn t={t("حفظ")} on={save} disabled={!!busy} s={{ flex: 1 }} />
        <Btn
          t={busy === "share" ? t("جارٍ…") : t("مشاركة نسخة")}
          c={C.mut}
          on={() => run("share")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
      </Row>
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={busy === "upload-db" ? t("جارٍ…") : t("نسخ قاعدة البيانات")}
          c={G}
          on={() => run("upload-db")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "upload-stats" ? t("جارٍ…") : t("نسخ الإحصائيات")}
          c={G}
          on={() => run("upload-stats")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
      </Row>
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={busy === "restore-db" ? t("جارٍ…") : t("استعادة قاعدة البيانات")}
          c={C.pri}
          on={() => run("restore-db")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "restore-stats" ? t("جارٍ…") : t("استعادة الإحصائيات")}
          c={C.pri}
          on={() => run("restore-stats")}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
      </Row>
      {!!chatId && (
        <Btn
          t={busy === "unlink" ? t("جارٍ…") : t("إلغاء الربط")}
          c={C.mut}
          on={() => run("unlink")}
          disabled={!!busy}
          s={{ marginTop: 8 }}
        />
      )}
      {!!status && (
        <M t={status} s={{ marginTop: 8, color: G, fontWeight: "700" }} />
      )}
      </Card>
    </>
  );
};
