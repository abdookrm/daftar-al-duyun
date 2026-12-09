import React from "react";
import { Linking, View } from "react-native";
import { Btn, Card, In, M, Row } from "./components";
import { C, G, Text } from "./theme";
import { showAlert } from "./dialogs";
import { phoneLinks, validPhone } from "../cloud-config";
import { translateError } from "../i18n";

const openFirst = async (urls) => {
  let lastError = null;
  for (const url of urls) {
    try {
      await Linking.openURL(url);
      return true;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("تعذّر فتح الرابط.");
};

export const PhoneCard = ({
  phone,
  onChange,
  onSave,
  onLinkTelegram,
  linkedTitle,
  busy,
  t,
  lang,
}) => {
  const openWhatsApp = async () => {
    if (!validPhone(phone))
      return showAlert(
        t("رقم الهاتف غير صالح"),
        t("أدخل الرقم مع رمز الدولة، مثال: +249912345678"),
      );
    try {
      const links = phoneLinks(phone);
      await openFirst([links.whatsapp, links.whatsappWeb]);
    } catch (error) {
      showAlert(t("تعذّر فتح واتساب"), translateError(lang, error));
    }
  };
  const openTelegram = async () => {
    if (!validPhone(phone))
      return showAlert(
        t("رقم الهاتف غير صالح"),
        t("أدخل الرقم مع رمز الدولة، مثال: +249912345678"),
      );
    try {
      const links = phoneLinks(phone);
      await openFirst([links.telegram, links.telegramWeb]);
    } catch (error) {
      showAlert(t("تعذّر فتح تيليجرام"), translateError(lang, error));
    }
  };
  return (
    <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>
        {t("رقم الهاتف")}
      </Text>
      <M
        t={t(
          "رقمك الخاص يفتح محادثتك مع نفسك في واتساب أو تيليجرام، ويمكن ربط التطبيق بمحادثة تيليجرام الخاصة بك.",
        )}
        s={{ marginVertical: 6 }}
      />
      <In
        value={phone}
        onChangeText={onChange}
        placeholder={t("مثال: +249912345678")}
        keyboardType="phone-pad"
        editable={!busy}
      />
      <Row s={{ gap: 8, flexWrap: "wrap" }}>
        <Btn
          t={t("حفظ الرقم")}
          c={C.pri}
          on={() => onSave(String(phone || "").trim())}
          disabled={!!busy}
          s={{ flex: 1, minWidth: 110 }}
        />
        <Btn
          t={t("فتح واتساب")}
          c={G}
          on={openWhatsApp}
          disabled={!!busy}
          s={{ flex: 1, minWidth: 110 }}
        />
      </Row>
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={t("فتح تيليجرام")}
          c={C.pri}
          on={openTelegram}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "link" ? t("جارٍ…") : t("ربط محادثتي الخاصة")}
          c={G}
          on={onLinkTelegram}
          disabled={!!busy}
          s={{ flex: 1 }}
        />
      </Row>
      {!!linkedTitle && (
        <M
          t={t("محادثة مرتبطة: {title}", { title: linkedTitle })}
          s={{ marginTop: 6, fontSize: 11, color: G, fontWeight: "700" }}
        />
      )}
      <M
        t={t(
          "قد يطلب تيليجرام السماح بالعثور عليك برقم الهاتف. لا يُرسل رقمك إلى أي خادم من التطبيق.",
        )}
        s={{ marginTop: 6, fontSize: 10, color: C.mut }}
      />
    </Card>
  );
};
