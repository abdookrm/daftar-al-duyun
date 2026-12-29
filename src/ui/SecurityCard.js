import { useEffect, useRef, useState } from "react";
import { Platform, Switch, View } from "react-native";
import { Btn, Card, In, M, Row } from "./components";
import { C, R, Text } from "./theme";
import {
  clearLockConfig,
  createLockConfig,
  getBiometricStatus,
  isDesktopApp,
  isValidPin,
  saveLockConfig,
  setLockBiometric,
  verifyLockPin,
} from "../lock";

const pinInput = (value, setValue, editable = true) => ({
  value,
  onChangeText: (text) => setValue(String(text).replace(/\D/g, "")),
  keyboardType: "number-pad",
  secureTextEntry: true,
  maxLength: 8,
  editable,
});

export function SecurityCard({ config, onChange, t }) {
  const [mode, setMode] = useState("idle");
  const [currentPin, setCurrentPin] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [biometric, setBiometric] = useState(Boolean(config?.biometric));
  const [status, setStatus] = useState({
    available: false,
    enrolled: false,
    label: "",
  });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    getBiometricStatus().then((next) => alive && setStatus(next));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    setBiometric(Boolean(config?.biometric));
  }, [config?.biometric]);

  const reset = () => {
    setMode("idle");
    setCurrentPin("");
    setPin("");
    setConfirmPin("");
    setError("");
  };

  const run = async (action) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    // Let the busy state paint before PBKDF2 and secure storage work starts.
    await new Promise((resolve) => setTimeout(resolve, 40));
    try {
      await action();
    } catch (e) {
      setError(t(String(e?.message || e)));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const validateNewPin = () => {
    if (!isValidPin(pin))
      throw new Error("رمز PIN غير صالح. استخدم 4 إلى 8 أرقام.");
    if (pin !== confirmPin) throw new Error("الرمزان غير متطابقين.");
  };

  const enable = () =>
    run(async () => {
      validateNewPin();
      if (biometric && (!status.available || !status.enrolled))
        throw new Error("البصمة أو الوجه غير متاحة على هذا الجهاز.");
      const next = await createLockConfig(pin, biometric);
      await saveLockConfig(next);
      onChange(next, pin);
      setNotice(t("تم تفعيل قفل التطبيق."));
      reset();
    });

  const change = () =>
    run(async () => {
      if (!(await verifyLockPin(currentPin, config)))
        throw new Error("الرمز الحالي غير صحيح.");
      validateNewPin();
      await new Promise((resolve) => setTimeout(resolve, 0));
      const next = await createLockConfig(pin, config?.biometric);
      await saveLockConfig(next);
      onChange(next, pin);
      setNotice(t("تم تغيير رمز PIN."));
      reset();
    });

  const disable = () =>
    run(async () => {
      if (!(await verifyLockPin(currentPin, config)))
        throw new Error("الرمز الحالي غير صحيح.");
      await clearLockConfig();
      onChange(null);
      setNotice(t("تم تعطيل قفل التطبيق."));
      reset();
    });

  const toggleBiometric = (value) =>
    run(async () => {
      if (value && (!status.available || !status.enrolled))
        throw new Error("البصمة أو الوجه غير متاحة على هذا الجهاز.");
      const next = await setLockBiometric(config, value);
      onChange(next);
      setBiometric(value);
      setNotice(t("تم تحديث إعداد البصمة."));
    });

  const web = Platform.OS === "web";
  const desktop = isDesktopApp();
  const limitedBiometrics = web || desktop;
  const biometricLabel = status.label ? t(status.label) : t("البصمة أو الوجه");
  const unavailableMessage = desktop
    ? t("البصمة أو الوجه غير متاحة على سطح المكتب. استخدم رمز PIN.")
    : t("البصمة أو الوجه غير متاحة على الويب. استخدم رمز PIN.");

  return (
    <Card>
      <Text style={{ fontWeight: "700" }}>{t("قفل التطبيق")}</Text>
      <M
        t={t(
          "احمِ التطبيق برمز PIN أو بصمة الجهاز عند فتحه فقط. يبقى الرمز في ذاكرة الجلسة للنسخ والمزامنة، ويُطلب مرة أخرى عند استعادة نسخة تستبدل البيانات الحالية.",
        )}
        s={{ marginVertical: 6 }}
      />
      <M
        t={
          limitedBiometrics
            ? unavailableMessage
            : status.available
              ? status.enrolled
                ? t("البصمة أو الوجه متاحة: {label}", { label: biometricLabel })
                : t("البصمة أو الوجه غير مسجلة في الجهاز.")
              : t("البصمة أو الوجه غير متاحة على هذا الجهاز.")
        }
        s={{ marginBottom: 6 }}
      />
          {config ? (
            <>
              <Row s={{ marginTop: 4 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "700" }}>
                    {t("قفل التطبيق مفعّل")}
                  </Text>
                  <M
                    t={t("البصمة أو الوجه: {state}", {
                      state: config.biometric ? t("مفعّلة") : t("غير مفعّلة"),
                    })}
                  />
                </View>
                {limitedBiometrics ? null : (
                  <Switch
                    value={Boolean(config.biometric)}
                    onValueChange={(value) =>
                      busy ? null : toggleBiometric(value)
                    }
                    disabled={busy || (!status.available && !config.biometric)}
                  />
                )}
              </Row>
              {mode === "idle" ? (
                <Row s={{ marginTop: 8 }}>
                  <Btn
                    t={t("تغيير رمز PIN")}
                    c={C.mut}
                    on={() => {
                      reset();
                      setMode("change");
                    }}
                    s={{ flex: 1, marginHorizontal: 3 }}
                  />
                  <Btn
                    t={t("تعطيل القفل")}
                    c={R}
                    on={() => {
                      reset();
                      setMode("disable");
                    }}
                    s={{ flex: 1, marginHorizontal: 3 }}
                  />
                </Row>
              ) : (
                <>
                  <In
                    {...pinInput(currentPin, setCurrentPin, !busy)}
                    placeholder={t("الرمز الحالي")}
                  />
                  {mode === "change" ? (
                    <>
                      <In
                        {...pinInput(pin, setPin, !busy)}
                        placeholder={t("رمز PIN الجديد (4-8 أرقام)")}
                      />
                      <In
                        {...pinInput(confirmPin, setConfirmPin, !busy)}
                        placeholder={t("تأكيد رمز PIN الجديد")}
                      />
                    </>
                  ) : null}
                  <Row s={{ marginTop: 4 }}>
                    <Btn
                      t={
                        busy
                          ? t("جارٍ الحفظ…")
                          : mode === "change"
                            ? t("حفظ الرمز")
                            : t("تعطيل القفل")
                      }
                      c={mode === "change" ? C.pri : R}
                      on={busy ? undefined : mode === "change" ? change : disable}
                      s={{ flex: 1, marginHorizontal: 3, opacity: busy ? 0.65 : 1 }}
                    />
                    <Btn
                      t={t("إلغاء")}
                      c={C.mut}
                      on={busy ? undefined : reset}
                      s={{ flex: 1, marginHorizontal: 3, opacity: busy ? 0.65 : 1 }}
                    />
                  </Row>
                </>
              )}
            </>
          ) : (
            <>
              <In
                {...pinInput(pin, setPin, !busy)}
                placeholder={t("رمز PIN (4-8 أرقام)")}
              />
              <In
                {...pinInput(confirmPin, setConfirmPin, !busy)}
                placeholder={t("تأكيد رمز PIN")}
              />
              {limitedBiometrics ? null : (
                <Row s={{ marginTop: 4 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700" }}>
                      {t("استخدام البصمة أو الوجه")}
                    </Text>
                    <M t={t("يمكنك استخدامها بدل إدخال الرمز عند فتح التطبيق.")} />
                  </View>
                  <Switch
                    value={biometric}
                    onValueChange={(value) => setBiometric(value)}
                    disabled={!status.available || !status.enrolled}
                  />
                </Row>
              )}
              <Btn
                t={busy ? t("جارٍ الحفظ…") : t("تفعيل قفل التطبيق")}
                on={busy ? undefined : enable}
                s={{ marginTop: 10, opacity: busy ? 0.65 : 1 }}
              />
            </>
          )}
      {error ? (
        <Text style={{ color: R, marginTop: 8 }}>{error}</Text>
      ) : null}
      {notice ? (
        <Text style={{ color: C.priText, marginTop: 8 }}>{notice}</Text>
      ) : null}
    </Card>
  );
}
