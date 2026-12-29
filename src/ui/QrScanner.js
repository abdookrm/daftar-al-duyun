import { useEffect, useRef, useState } from "react";
import { Modal, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Btn, M } from "./components";
import { C, G, R, Text } from "./theme";
import { isExperimentalMacFeatureDisabled } from "../experimental";

export const QrScanner = ({ visible, onClose, onScanned, t }) => {
  const blocked = isExperimentalMacFeatureDisabled("qrCamera");
  const [permission, requestPermission] = useCameraPermissions();
  const [error, setError] = useState("");
  const handledRef = useRef(false);
  const requestedRef = useRef(false);

  useEffect(() => {
    if (!visible || blocked) {
      handledRef.current = false;
      requestedRef.current = false;
      setError("");
      return;
    }
    if (
      permission &&
      !permission.granted &&
      permission.canAskAgain &&
      !requestedRef.current
    ) {
      requestedRef.current = true;
      requestPermission().catch(() => {});
    }
  }, [visible, blocked, permission?.granted, permission?.canAskAgain]);

  if (!visible || blocked) return null;
  const granted = Boolean(permission?.granted);
  const denied = permission && !permission.granted && !permission.canAskAgain;
  const scan = ({ data }) => {
    if (handledRef.current) return;
    const value = String(data || "").trim();
    if (!value) return;
    handledRef.current = true;
    onScanned?.(value);
  };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: C.overlay,
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 520,
            backgroundColor: C.card,
            borderColor: C.divider,
            borderWidth: 1,
            borderRadius: C.radiusLg,
            padding: 16,
          }}
        >
          <Text style={{ color: C.tx, fontSize: 17, fontWeight: "800" }}>
            {t("مسح رمز QR")}
          </Text>
          <M
            t={t(
              "وجّه الكاميرا نحو رمز QR. لا تشارك رمز QR مع جهاز أو شخص غير موثوق.",
            )}
            s={{ marginTop: 4, marginBottom: 12, fontSize: 12 }}
          />
          {granted ? (
            <View
              style={{
                height: 340,
                borderRadius: 12,
                overflow: "hidden",
                backgroundColor: "#000",
              }}
            >
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={scan}
                onMountError={() =>
                  setError(t("تعذّر تشغيل الكاميرا على هذا الجهاز."))
                }
              />
            </View>
          ) : (
            <View
              style={{
                minHeight: 160,
                alignItems: "center",
                justifyContent: "center",
                padding: 12,
                borderRadius: 12,
                backgroundColor: C.soft,
              }}
            >
              <M
                t={
                  denied
                    ? t(
                        "تم رفض إذن الكاميرا. فعّل الكاميرا من إعدادات الجهاز ثم أعد المحاولة.",
                      )
                    : t("يحتاج التطبيق إلى إذن الكاميرا لمسح الرمز.")
                }
                s={{ textAlign: "center", fontSize: 13 }}
              />
              {!denied && (
                <Btn
                  t={t("السماح بالكاميرا")}
                  c={G}
                  on={() => requestPermission().catch(() => {})}
                  s={{ marginTop: 12, minWidth: 180 }}
                />
              )}
            </View>
          )}
          {!!error && (
            <M t={error} s={{ color: R, marginTop: 8, fontSize: 12 }} />
          )}
          <Btn t={t("إغلاق")} c={C.mut} on={onClose} s={{ marginTop: 12 }} />
        </View>
      </View>
    </Modal>
  );
};
