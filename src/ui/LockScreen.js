import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { Btn, Card, In, M } from "./components";
import { Icon } from "./Icon";
import { C, R, Text } from "./theme";

export function LockScreen({
  t,
  config,
  biometricStatus,
  busy,
  error,
  onPin,
  onBiometric,
}) {
  const [pin, setPin] = useState("");
  const prompted = useRef(false);
  const canBiometric =
    Boolean(config?.biometric) &&
    Boolean(biometricStatus?.available) &&
    Boolean(biometricStatus?.enrolled);

  useEffect(() => {
    if (!canBiometric || prompted.current) return;
    prompted.current = true;
    onBiometric();
  }, [canBiometric, onBiometric]);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: C.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 28,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <Card
          s={{
            width: "100%",
            maxWidth: 420,
            minHeight: 420,
            padding: 24,
            marginBottom: 0,
            justifyContent: "center",
          }}
        >
          <View style={{ alignItems: "center" }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: C.soft,
                borderWidth: 1,
                borderColor: C.bd,
                marginBottom: 14,
              }}
            >
              <Icon name="lock" size={30} color={C.pri} strokeWidth={1.7} />
            </View>
            <Text
              style={{
                fontSize: 24,
                fontWeight: "800",
                textAlign: "center",
                color: C.tx,
                marginBottom: 6,
              }}
            >
              {t("التطبيق مقفل")}
            </Text>
            <M
              t={t("أدخل رمز PIN للمتابعة.")}
              s={{ textAlign: "center", marginBottom: 14, fontSize: 13 }}
            />
          </View>
          <In
            value={pin}
            onChangeText={(value) => setPin(String(value).replace(/\D/g, ""))}
            placeholder={t("رمز PIN")}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={8}
            autoFocus={!canBiometric}
            returnKeyType="done"
            blurOnSubmit
            onSubmitEditing={() => pin && onPin(pin)}
            editable={!busy}
            style={{
              textAlign: "center",
              fontSize: 20,
              letterSpacing: 5,
              paddingVertical: 12,
              marginTop: 2,
            }}
          />
          {error ? (
            <Text
              style={{
                color: R,
                textAlign: "center",
                marginTop: 4,
                marginBottom: 2,
                fontSize: 12,
              }}
            >
              {error}
            </Text>
          ) : null}
          <Btn
            t={busy ? t("جارٍ التحقق…") : t("فتح")}
            on={busy ? undefined : () => pin && onPin(pin)}
            s={{ marginTop: 12, opacity: busy ? 0.65 : 1 }}
          />
          {canBiometric ? (
            <Btn
              t={
                error
                  ? t("إعادة المحاولة بالبصمة")
                  : t("فتح بالبصمة أو الوجه")
              }
              c={C.mut}
              on={busy ? undefined : onBiometric}
              s={{ marginTop: 10, opacity: busy ? 0.65 : 1 }}
            />
          ) : null}
          {canBiometric && error ? (
            <M
              t={t("يمكنك إعادة المحاولة بالبصمة أو إدخال رمز PIN.")}
              s={{ textAlign: "center", fontSize: 10, marginTop: 8 }}
            />
          ) : null}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
