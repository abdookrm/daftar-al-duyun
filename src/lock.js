import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

const STORE_KEY = "daftar-al-duyun.app-lock";
const PIN_RE = /^\d{4,8}$/;

export const isValidPin = (pin) => PIN_RE.test(String(pin || ""));

const hashPin = (pin, salt) =>
  Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
  );

const parseStored = (raw) => {
  if (!raw) return null;
  try {
    const config = JSON.parse(raw);
    if (!config?.salt || !config?.hash) return null;
    return {
      salt: String(config.salt),
      hash: String(config.hash),
      biometric: Boolean(config.biometric),
    };
  } catch (error) {
    return null;
  }
};

const webStorage = () => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch (error) {
    return null;
  }
};

const desktopBridge = () =>
  typeof globalThis !== "undefined" && globalThis.daftarDesktop?.isDesktop
    ? globalThis.daftarDesktop
    : null;

export const isDesktopApp = () => Boolean(desktopBridge());

const readStored = async () => {
  const bridge = desktopBridge();
  if (bridge?.secureStore?.get) {
    try {
      const value = await bridge.secureStore.get(STORE_KEY);
      if (value != null) return value;
    } catch (error) {}
  }
  if (Platform.OS === "web") return webStorage()?.getItem(STORE_KEY) ?? null;
  return SecureStore.getItemAsync(STORE_KEY);
};

const writeStored = async (raw) => {
  const bridge = desktopBridge();
  if (bridge?.secureStore?.set) {
    try {
      await bridge.secureStore.set(STORE_KEY, raw);
      return;
    } catch (error) {}
  }
  if (Platform.OS === "web") {
    const storage = webStorage();
    if (!storage) throw new Error("تعذّر حفظ إعدادات القفل.");
    storage.setItem(STORE_KEY, raw);
    return;
  }
  await SecureStore.setItemAsync(STORE_KEY, raw);
};

const clearStored = async () => {
  const bridge = desktopBridge();
  if (bridge?.secureStore?.delete) {
    try {
      await bridge.secureStore.delete(STORE_KEY);
    } catch (error) {}
  }
  if (Platform.OS === "web") {
    webStorage()?.removeItem(STORE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(STORE_KEY);
};

export async function readLockConfig() {
  try {
    return parseStored(await readStored());
  } catch (error) {
    return null;
  }
}

export async function createLockConfig(pin, biometric = false) {
  if (!isValidPin(pin)) throw new Error("رمز PIN غير صالح. استخدم 4 إلى 8 أرقام.");
  const salt = Crypto.randomUUID();
  return {
    salt,
    hash: await hashPin(pin, salt),
    biometric: Boolean(biometric),
  };
}

export async function saveLockConfig(config) {
  await writeStored(JSON.stringify(config));
  return config;
}

export async function clearLockConfig() {
  await clearStored();
}

export async function verifyLockPin(pin, config) {
  if (!config?.salt || !config?.hash) return false;
  if (!isValidPin(pin)) return false;
  return (await hashPin(String(pin), config.salt)) === config.hash;
}

export async function setLockBiometric(config, enabled) {
  const next = { ...config, biometric: Boolean(enabled) };
  await saveLockConfig(next);
  return next;
}

export async function getBiometricStatus() {
  if (Platform.OS === "web" || isDesktopApp())
    return { available: false, enrolled: false, label: "" };
  try {
    const available = await LocalAuthentication.hasHardwareAsync();
    const enrolled = available
      ? await LocalAuthentication.isEnrolledAsync()
      : false;
    const types = available
      ? await LocalAuthentication.supportedAuthenticationTypesAsync()
      : [];
    const label = types.includes(
      LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION,
    )
      ? "الوجه"
      : types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
        ? "البصمة"
        : "البصمة أو الوجه";
    return { available, enrolled, label };
  } catch (error) {
    return { available: false, enrolled: false, label: "" };
  }
}

export async function authenticateBiometric({
  promptMessage = "فتح التطبيق",
  cancelLabel = "إلغاء",
} = {}) {
  if (Platform.OS === "web" || isDesktopApp()) return false;
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel,
      disableDeviceFallback: true,
    });
    return Boolean(result?.success);
  } catch (error) {
    return false;
  }
}
