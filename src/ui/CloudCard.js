import React, { useState } from "react";
import { Alert } from "react-native";
import { Btn, Card, In, M, Row } from "./components";
import { C, G, Text } from "./theme";
import {
  shareBackupFile,
  uploadTelegramBackup,
  discoverTelegramChat,
} from "../cloud";
import { translateError } from "../i18n";

export const CloudCard = ({ state, settings, onSave, t, lang }) => {
  const cloud = settings?.cloud || {};
  const [whatsapp, setWhatsapp] = useState(String(cloud.whatsapp || ""));
  const [telegram, setTelegram] = useState(String(cloud.telegram || ""));
  const [token, setToken] = useState(String(cloud.telegramToken || ""));
  const [chatId, setChatId] = useState(String(cloud.telegramChatId || ""));
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const values = () => ({
    whatsapp: whatsapp.trim(),
    telegram: telegram.trim().replace(/^@+/, ""),
    telegramToken: token.trim(),
    telegramChatId: chatId.trim(),
  });
  const save = () => {
    onSave(values());
    setStatus(t("تم حفظ بيانات النسخ السحابي."));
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
      } else if (kind === "link") {
        const chat = await discoverTelegramChat(token, telegram);
        setChatId(chat.chatId);
        onSave({ ...values(), telegramChatId: chat.chatId });
        setStatus(t("تم ربط محادثة تيليجرام: {title}", { title: chat.title }));
      } else if (kind === "upload") {
        let id = chatId.trim();
        if (!id) {
          const chat = await discoverTelegramChat(token, telegram);
          id = chat.chatId;
          setChatId(id);
        }
        await uploadTelegramBackup(state, {
          token,
          chatId: id,
          dialogTitle: t("نسخة احتياطية دفتر الديون"),
        });
        onSave({ ...values(), telegramChatId: id });
        setStatus(t("تم رفع النسخة الاحتياطية إلى محادثة تيليجرام."));
      }
    } catch (error) {
      Alert.alert(t("تعذّر النسخ السحابي"), translateError(lang, error));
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
      <M t={t("رقم واتساب الخاص")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("مثال: +249912345678")}
        keyboardType="phone-pad"
        value={whatsapp}
        onChangeText={setWhatsapp}
      />
      <M t={t("معرف تيليجرام بدون @")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("مثال: username")}
        value={telegram}
        onChangeText={setTelegram}
      />
      <M t={t("توكن بوت تيليجرام")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("التوكن من BotFather")}
        value={token}
        onChangeText={setToken}
        secureTextEntry
      />
      <M t={t("معرف محادثة تيليجرام")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("يُكتشف تلقائيًا بعد ربط المحادثة")}
        value={chatId}
        onChangeText={setChatId}
      />
      <M
        t={t(
          "لتيليجرام: أنشئ بوتًا عبر BotFather، أرسل له رسالة، ثم الصق التوكن واضغط ربط المحادثة.",
        )}
        s={{ fontSize: 11, marginBottom: 6 }}
      />
      <M
        t={t("يبقى توكن البوت على جهازك ويُستبعد من ملف النسخة المشترك.")}
        s={{ fontSize: 10, marginBottom: 8, color: C.mut }}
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
          t={busy === "link" ? t("جارٍ…") : t("ربط تيليجرام")}
          c={C.pri}
          on={() => run("link")}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "upload" ? t("جارٍ…") : t("رفع إلى تيليجرام")}
          c={G}
          on={() => run("upload")}
          s={{ flex: 1 }}
        />
      </Row>
      {!!status && (
        <M t={status} s={{ marginTop: 8, color: G, fontWeight: "700" }} />
      )}
    </Card>
  );
};

