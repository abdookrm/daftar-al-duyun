import React, { useState } from "react";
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
} from "../cloud";
import { translateError } from "../i18n";
import { formatAmount } from "../format";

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

export const CloudCard = ({ state, settings, onSave, onRestore, t, lang }) => {
  const cloud = settings?.cloud || {};
  const [whatsapp, setWhatsapp] = useState(String(cloud.whatsapp || ""));
  const [telegram, setTelegram] = useState(String(cloud.telegram || ""));
  const [token, setToken] = useState(String(cloud.telegramToken || ""));
  const [chatId, setChatId] = useState(String(cloud.telegramChatId || ""));
  const [chatTitle, setChatTitle] = useState(
    String(cloud.telegramChatTitle || ""),
  );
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
  const [stats, setStats] = useState(cloud.telegramStats || null);
  const [botName, setBotName] = useState("");
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const values = () => ({
    whatsapp: whatsapp.trim(),
    telegram: telegram.trim().replace(/^@+/, ""),
    telegramToken: token.trim(),
    telegramChatId: chatId.trim(),
    telegramChatTitle: chatTitle.trim(),
    telegramLastFileId: dbFileId,
    telegramLastFileName: dbFileName,
    telegramLastUploadedAt: dbUploadedAt,
    telegramLastDbFileId: dbFileId,
    telegramLastDbFileName: dbFileName,
    telegramLastDbUploadedAt: dbUploadedAt,
    telegramLastStatsFileId: statsFileId,
    telegramLastStatsFileName: statsFileName,
    telegramLastStatsUploadedAt: statsUploadedAt,
    telegramStats: stats || undefined,
  });
  const save = () => {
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
    setChatTitle(chat.title);
    onSave({
      ...values(),
      telegramChatId: chat.chatId,
      telegramChatTitle: chat.title,
    });
    return chat.chatId;
  };
  const run = async (kind) => {
    setBusy(kind);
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
        setChatTitle(chat.title);
        setDbFileId("");
        setDbFileName("");
        setDbUploadedAt("");
        setStatsFileId("");
        setStatsFileName("");
        setStatsUploadedAt("");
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
          telegramLastStatsFileId: "",
          telegramLastStatsFileName: "",
          telegramLastStatsUploadedAt: "",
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
        setDbFileId(fileId);
        setDbFileName(fileName);
        setDbUploadedAt(uploadedAt);
        onSave({
          ...values(),
          telegramChatId: id,
          telegramLastFileId: fileId,
          telegramLastFileName: fileName,
          telegramLastUploadedAt: uploadedAt,
          telegramLastDbFileId: fileId,
          telegramLastDbFileName: fileName,
          telegramLastDbUploadedAt: uploadedAt,
        });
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
        const snapshot = result?.stats || null;
        setStatsFileId(fileId);
        setStatsFileName(fileName);
        setStatsUploadedAt(uploadedAt);
        if (snapshot) setStats(snapshot);
        onSave({
          ...values(),
          telegramChatId: id,
          telegramLastStatsFileId: fileId,
          telegramLastStatsFileName: fileName,
          telegramLastStatsUploadedAt: uploadedAt,
          telegramStats: snapshot || stats,
        });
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
      } else if (kind === "unlink") {
        setChatId("");
        setChatTitle("");
        setDbFileId("");
        setDbFileName("");
        setDbUploadedAt("");
        setStatsFileId("");
        setStatsFileName("");
        setStatsUploadedAt("");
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
          telegramLastStatsFileId: "",
          telegramLastStatsFileName: "",
          telegramLastStatsUploadedAt: "",
        });
        setStatus(t("تم إلغاء ربط المحادثة. يمكنك ربط محادثة أخرى."));
      }
    } catch (error) {
      showAlert(t("تعذّر النسخ السحابي"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };
  return (
    <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>
        {t("النسخ الاحتياطي السحابي")}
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
      />
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={busy === "test" ? t("جارٍ…") : t("اختبار التوكن")}
          c={C.pri}
          on={() => run("test")}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "link" ? t("جارٍ…") : t("ربط المحادثة")}
          c={G}
          on={() => run("link")}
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
      />
      <M t={t("معرف محادثة تيليجرام")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("يُكتشف تلقائيًا بعد ربط المحادثة")}
        value={chatId}
        onChangeText={setChatId}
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
      <M
        t={t(
          "كل زر يرفع ملفًا منفصلًا: قاعدة البيانات الكاملة، أو الإحصائيات المجمعة فقط. الاستعادة تستخدم آخر ملف من النوع المحدد.",
        )}
        s={{ fontSize: 10, marginTop: 8, color: C.mut }}
      />
      <M
        t={t("يبقى توكن البوت على جهازك ويُستبعد من ملف النسخة المشترك.")}
        s={{ fontSize: 10, marginTop: 4, marginBottom: 8, color: C.mut }}
      />
      <Row s={{ gap: 8 }}>
        <Btn t={t("حفظ")} on={save} s={{ flex: 1 }} />
        <Btn
          t={busy === "share" ? t("جارٍ…") : t("مشاركة نسخة")}
          c={C.mut}
          on={() => run("share")}
          s={{ flex: 1 }}
        />
      </Row>
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={busy === "upload-db" ? t("جارٍ…") : t("نسخ قاعدة البيانات")}
          c={G}
          on={() => run("upload-db")}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "upload-stats" ? t("جارٍ…") : t("نسخ الإحصائيات")}
          c={G}
          on={() => run("upload-stats")}
          s={{ flex: 1 }}
        />
      </Row>
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={busy === "restore-db" ? t("جارٍ…") : t("استعادة قاعدة البيانات")}
          c={C.pri}
          on={() => run("restore-db")}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "restore-stats" ? t("جارٍ…") : t("استعادة الإحصائيات")}
          c={C.pri}
          on={() => run("restore-stats")}
          s={{ flex: 1 }}
        />
      </Row>
      {!!chatId && (
        <Btn
          t={busy === "unlink" ? t("جارٍ…") : t("إلغاء الربط")}
          c={C.mut}
          on={() => run("unlink")}
          s={{ marginTop: 8 }}
        />
      )}
      {!!status && (
        <M t={status} s={{ marginTop: 8, color: G, fontWeight: "700" }} />
      )}
    </Card>
  );
};
