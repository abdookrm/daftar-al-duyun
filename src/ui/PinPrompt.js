import React, { useEffect, useState } from "react";
import { Btn, In, M, Row, Sheet } from "./components";
import { C, R, Text } from "./theme";

export function PinPrompt({
  visible,
  title,
  message,
  busy,
  error,
  onCancel,
  onSubmit,
  t,
}) {
  const [pin, setPin] = useState("");

  useEffect(() => {
    if (visible) setPin("");
  }, [visible]);

  if (!visible) return null;

  return (
    <Sheet
      onClose={busy ? undefined : onCancel}
      footer={
        <Row>
          <Btn
            t={t("إلغاء")}
            c={C.mut}
            on={busy ? undefined : onCancel}
            s={{ flex: 1, marginHorizontal: 3, opacity: busy ? 0.65 : 1 }}
          />
          <Btn
            t={busy ? t("جارٍ التحقق…") : t("تأكيد")}
            on={busy ? undefined : () => pin && onSubmit(pin)}
            s={{ flex: 1, marginHorizontal: 3, opacity: busy ? 0.65 : 1 }}
          />
        </Row>
      }
    >
      <Text style={{ fontSize: 18, fontWeight: "700", color: C.tx }}>
        {title}
      </Text>
      <M t={message} s={{ marginVertical: 10 }} />
      <In
        value={pin}
        onChangeText={(value) => setPin(String(value).replace(/\D/g, ""))}
        placeholder={t("رمز PIN")}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={8}
        autoFocus
        returnKeyType="done"
        blurOnSubmit
        editable={!busy}
        onSubmitEditing={() => pin && onSubmit(pin)}
      />
      {error ? (
        <Text style={{ color: R, marginTop: 4 }}>{error}</Text>
      ) : null}
    </Sheet>
  );
}
