import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Btn, In, M } from "./components";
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
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: 28,
        paddingBottom: 80,
        backgroundColor: C.bg,
      }}
    >
      <Text style={{ fontSize: 54, textAlign: "center", marginBottom: 12 }}>
        🔒
      </Text>
      <Text
        style={{
          fontSize: 24,
          fontWeight: "700",
          textAlign: "center",
          color: C.tx,
          marginBottom: 8,
        }}
      >
        {t("التطبيق مقفل")}
      </Text>
      <M
        t={t("أدخل رمز PIN للمتابعة.")}
        s={{ textAlign: "center", marginBottom: 18, fontSize: 14 }}
      />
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
      />
      {error ? (
        <Text
          style={{
            color: R,
            textAlign: "center",
            marginTop: 4,
            marginBottom: 4,
          }}
        >
          {error}
        </Text>
      ) : null}
      <Btn
        t={busy ? t("جارٍ التحقق…") : t("فتح")}
        on={busy ? undefined : () => pin && onPin(pin)}
        s={{ marginTop: 10, opacity: busy ? 0.65 : 1 }}
      />
      {canBiometric ? (
        <Btn
          t={t("فتح بالبصمة أو الوجه")}
          c={C.mut}
          on={busy ? undefined : onBiometric}
          s={{ marginTop: 10, opacity: busy ? 0.65 : 1 }}
        />
      ) : null}
    </View>
  );
}
