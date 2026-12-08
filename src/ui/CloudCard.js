import React, { useState } from "react";
import { Linking } from "react-native";
import { showAlert } from "./dialogs";
import { Btn, Card, In, M, Row } from "./components";
import { C, G, Text } from "./theme";
import {
  shareBackupFile,
  uploadTelegramBackup,
  discoverTelegramChat,
  validateTelegramToken,
  downloadTelegramBackup,
} from "../cloud";
import { translateError } from "../i18n";

export const CloudCard = ({ state, settings, onSave, onRestore, t, lang }) => {
  const cloud = settings?.cloud || {};
  const [whatsapp, setWhatsapp] = useState(String(cloud.whatsapp || ""));
  const [telegram, setTelegram] = useState(String(cloud.telegram || ""));
  const [token, setToken] = useState(String(cloud.telegramToken || ""));
  const [chatId, setChatId] = useState(String(cloud.telegramChatId || ""));
  const [chatTitle, setChatTitle] = useState(
    String(cloud.telegramChatTitle || ""),
  );
  const [lastFileId, setLastFileId] = useState(
    String(cloud.telegramLastFileId || ""),
  );
  const [lastFileName, setLastFileName] = useState(
    String(cloud.telegramLastFileName || ""),
  );
  const [lastUploadedAt, setLastUploadedAt] = useState(
    String(cloud.telegramLastUploadedAt || ""),
  );
  const [botName, setBotName] = useState("");
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const values = () => ({
    whatsapp: whatsapp.trim(),
    telegram: telegram.trim().replace(/^@+/, ""),
    telegramToken: token.trim(),
    telegramChatId: chatId.trim(),
    telegramChatTitle: chatTitle.trim(),
    telegramLastFileId: lastFileId,
    telegramLastFileName: lastFileName,
    telegramLastUploadedAt: lastUploadedAt,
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
        setLastFileId("");
        setLastFileName("");
        setLastUploadedAt("");
        onSave({
          ...values(),
          telegramChatId: chat.chatId,
          telegramChatTitle: chat.title,
          telegramLastFileId: "",
          telegramLastFileName: "",
          telegramLastUploadedAt: "",
        });
        setStatus(t("تم ربط محادثة تيليجرام: {title}", { title: chat.title }));
      } else if (kind === "upload") {
        let id = chatId.trim();
        let title = chatTitle;
        if (!id) {
          const chat = await discoverTelegramChat(token, telegram);
          id = chat.chatId;
          title = chat.title;
          setChatId(id);
          setChatTitle(title);
        }
        const result = await uploadTelegramBackup(state, {
          token,
          chatId: id,
          dialogTitle: t("نسخة احتياطية دفتر الديون"),
        });
        const document = result?.document || {};
        const uploadedAt = new Date().toISOString();
        setChatId(id);
        setChatTitle(title);
        setLastFileId(String(document.file_id || ""));
        setLastFileName(String(document.file_name || ""));
        setLastUploadedAt(uploadedAt);
        onSave({
          ...values(),
          telegramChatId: id,
          telegramChatTitle: title,
          telegramLastFileId: String(document.file_id || ""),
          telegramLastFileName: String(document.file_name || ""),
          telegramLastUploadedAt: uploadedAt,
        });
        setStatus(t("تم رفع النسخة الاحتياطية إلى محادثة تيليجرام."));
      } else if (kind === "restore") {
        if (!onRestore) throw new Error("استعادة النسخ غير متاحة الآن.");
        let id = chatId.trim();
        if (!id) {
          const chat = await discoverTelegramChat(token, telegram);
          id = chat.chatId;
          setChatId(id);
          setChatTitle(chat.title);
          onSave({
            ...values(),
            telegramChatId: id,
            telegramChatTitle: chat.title,
          });
        }
        const result = await downloadTelegramBackup({
          token,
          chatId: id,
          fileId: lastFileId,
          fileName: lastFileName,
        });
        const restored = await onRestore(result);
        if (restored)
          setStatus(t("تم استعادة النسخة الاحتياطية من تيليجرام."));
      } else if (kind === "unlink") {
        setChatId("");
        setChatTitle("");
        setLastFileId("");
        setLastFileName("");
        setLastUploadedAt("");
        onSave({
          ...values(),
          telegramChatId: "",
          telegramChatTitle: "",
          telegramLastFileId: "",
          telegramLastFileName: "",
          telegramLastUploadedAt: "",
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
      {!!lastUploadedAt && (
        <M
          t={t("آخر نسخة مرفوعة: {name} · {date}", {
            name: lastFileName || t("نسخة احتياطية"),
            date: new Date(lastUploadedAt).toLocaleString(
              lang === "en" ? "en" : "ar",
            ),
          })}
          s={{ marginTop: 4, color: C.mut, fontSize: 11 }}
        />
      )}
      <M
        t={t(
          "استعادة من تيليجرام تستخدم آخر نسخة رفعتها. إن لم تكن محفوظة، أرسل ملف JSON إلى البوت ثم اضغط استعادة.",
        )}
        s={{ fontSize: 10, marginTop: 6, color: C.mut }}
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
          t={busy === "upload" ? t("جارٍ…") : t("رفع إلى تيليجرام")}
          c={G}
          on={() => run("upload")}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "restore" ? t("جارٍ…") : t("استعادة من تيليجرام")}
          c={C.pri}
          on={() => run("restore")}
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
