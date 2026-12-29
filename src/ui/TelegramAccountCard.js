import { useEffect, useState } from "react";
import { View } from "react-native";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Card, M, Row } from "./components";
import { CloudProfile } from "./CloudProfile";
import { C, G, R, Text } from "./theme";
import { showAlert } from "./dialogs";
import { translateError } from "../i18n.js";
import { telegramWorkerUrl } from "../telegram-worker";
import {
  beginTelegramLogin,
  getTelegramAccount,
  logoutTelegramAccount,
} from "../telegram-login";

const accountName = (account) =>
  [account?.firstName, account?.lastName].filter(Boolean).join(" ") ||
  account?.username ||
  account?.id ||
  "";

export const TelegramAccountCard = ({ state, onSaveCloud, t, lang }) => {
  const cloud = state?.settings?.cloud || {};
  const workerUrl = telegramWorkerUrl(cloud.telegramWorkerUrl);
  const [account, setAccount] = useState(cloud.telegramAccount || null);
  const [linkedChat, setLinkedChat] = useState(
    Boolean(cloud.telegramAccountLinkedChat),
  );
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");

  const saveAccount = (next, linked = linkedChat) => {
    setAccount(next);
    setLinkedChat(linked);
    onSaveCloud?.({
      ...cloud,
      telegramAccount: next || null,
      telegramAccountLinkedChat: Boolean(linked),
    });
  };

  useEffect(() => {
    setAccount(cloud.telegramAccount || null);
    setLinkedChat(Boolean(cloud.telegramAccountLinkedChat));
  }, [cloud.telegramAccount, cloud.telegramAccountLinkedChat]);

  useEffect(() => {
    let alive = true;
    const finish = (result) => {
      if (!alive || !result?.account) return;
      setAccount(result.account);
      setLinkedChat(Boolean(result.linkedChat));
      if (
        JSON.stringify(cloud.telegramAccount || null) ===
          JSON.stringify(result.account) &&
        Boolean(cloud.telegramAccountLinkedChat) === Boolean(result.linkedChat)
      )
        return;
      onSaveCloud?.({
        ...cloud,
        telegramAccount: result.account,
        telegramAccountLinkedChat: Boolean(result.linkedChat),
      });
    };
    getTelegramAccount(workerUrl)
      .then(finish)
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [workerUrl]);

  const login = async () => {
    if (busy) return;
    setBusy("login");
    setStatus("");
    try {
      await beginTelegramLogin(workerUrl);
      setStatus(t("أكمل تسجيل الدخول في نافذة تيليجرام ثم عد إلى التطبيق."));
    } catch (error) {
      setStatus(translateError(lang, error));
    } finally {
      setBusy("");
    }
  };

  const logout = () => {
    if (busy) return;
    showAlert(t("تسجيل الخروج من حساب تيليجرام"), t("هل تريد تسجيل الخروج؟"), [
      { text: t("إلغاء"), style: "cancel" },
      {
        text: t("تسجيل الخروج"),
        style: "destructive",
        onPress: async () => {
          setBusy("logout");
          try {
            await logoutTelegramAccount(workerUrl);
            saveAccount(null, false);
            setStatus(t("تم تسجيل الخروج من حساب تيليجرام."));
          } catch (error) {
            setStatus(translateError(lang, error));
          } finally {
            setBusy("");
          }
        },
      },
    ]);
  };

  return (
    <Card>
      <Row s={{ alignItems: "center" }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("حساب تيليجرام")}
          </Text>
          <M
            t={t(
              "سجّل الدخول عبر Telegram Login Widget لربط هويتك بدفتر الديون. لا نرى كلمة مرورك.",
            )}
            s={{ marginTop: 4, fontSize: 12 }}
          />
        </View>
        <Text style={{ color: account ? G : C.mut, fontWeight: "700" }}>
          {account ? t("مرتبط") : t("غير مرتبط")}
        </Text>
      </Row>
      {account ? (
        <View style={{ marginTop: 12 }}>
          <CloudProfile
            name={accountName(account)}
            subtitle={[
              account.username ? `@${account.username}` : "",
              `ID ${account.id}`,
            ]
              .filter(Boolean)
              .join(" · ")}
            avatarUri={account.photoUrl || ""}
            size={42}
          />
          <M
            t={
              linkedChat
                ? t("الحساب مرتبط أيضًا بمحادثة تيليجرام للنسخ السحابي.")
                : t("الحساب مرتبط. اربط محادثة البوت لتفعيل النسخ السحابي.")
            }
            s={{ marginTop: 8, fontSize: 12, color: linkedChat ? G : C.mut }}
          />
          <ButtonRow style={{ marginTop: 12 }}>
            <ActionButton
              label={busy === "logout" ? t("جارٍ…") : t("تسجيل الخروج")}
              variant="secondary"
              onPress={logout}
              disabled={!!busy}
            />
          </ButtonRow>
        </View>
      ) : (
        <ButtonRow style={{ marginTop: 12 }}>
          <ActionButton
            label={busy === "login" ? t("جارٍ…") : t("الدخول بحساب تيليجرام")}
            variant="primary"
            onPress={login}
            disabled={!!busy}
          />
        </ButtonRow>
      )}
      {!!status && (
        <M
          t={status}
          s={{
            marginTop: 8,
            color: /تعذّر|غير|فشل/.test(status) ? R : G,
            fontWeight: "700",
          }}
        />
      )}
    </Card>
  );
};
