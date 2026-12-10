import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import {
  MAX_PBKDF2_ITERATIONS,
  PBKDF2_ITERATIONS,
  equalHashes,
  hashPin,
  lockoutRemaining,
  nextFailureState,
  verifyPinHash,
} from "./pin-crypto.js";

const STORE_KEY = "daftar-al-duyun.app-lock";
const PIN_RE = /^\d{4,8}$/;

export const isValidPin = (pin) => PIN_RE.test(String(pin || ""));

const hashPinLegacy = (pin, salt) =>
  Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
  );

const parseStored = (raw) => {
  if (!raw) return null;
  try {
    const config = JSON.parse(raw);
    if (!config?.salt || !config?.hash) return null;
    const version = Number(config.v) || 1;
    return {
      v: version,
      salt: String(config.salt),
      hash: String(config.hash),
      iterations:
        version >= 2
          ? Math.min(
              MAX_PBKDF2_ITERATIONS,
              Math.max(10000, Number(config.iterations) || PBKDF2_ITERATIONS),
            )
          : 0,
      biometric: Boolean(config.biometric),
      failedAttempts: Math.max(0, Number(config.failedAttempts) || 0),
      lockedUntil: Math.max(0, Number(config.lockedUntil) || 0),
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
      if (value != null) {
        try {
          webStorage()?.setItem(STORE_KEY, value);
        } catch (error) {}
        return value;
      }
    } catch (error) {}
  }
  if (Platform.OS === "web") return webStorage()?.getItem(STORE_KEY) ?? null;
  return SecureStore.getItemAsync(STORE_KEY);
};

const writeStored = async (raw) => {
  const bridge = desktopBridge();
  if (bridge?.secureStore?.set) {
    let saved = false;
    try {
      await bridge.secureStore.set(STORE_KEY, raw);
      saved = true;
    } catch (error) {}
    if (saved) {
      try {
        webStorage()?.setItem(STORE_KEY, raw);
      } catch (error) {}
      return;
    }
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
    v: 2,
    salt,
    iterations: PBKDF2_ITERATIONS,
    hash: await hashPin(pin, salt, PBKDF2_ITERATIONS),
    biometric: Boolean(biometric),
    failedAttempts: 0,
    lockedUntil: 0,
  };
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function saveLockConfig(config) {
  const raw = JSON.stringify(config);
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await writeStored(raw);
      if ((await readStored()) === raw) return config;
      lastError = new Error("لم يتم تأكيد حفظ إعدادات القفل.");
    } catch (error) {
      lastError = error;
    }
    await pause(80 * (attempt + 1));
  }
  throw lastError || new Error("تعذّر حفظ إعدادات القفل.");
}

export async function clearLockConfig() {
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await clearStored();
      if ((await readStored()) == null) return;
      lastError = new Error("لم يتم تأكيد حذف إعدادات القفل.");
    } catch (error) {
      lastError = error;
    }
    await pause(80 * (attempt + 1));
  }
  throw lastError || new Error("تعذّر حذف إعدادات القفل.");
}

export async function verifyLockPin(pin, config) {
  if (!config?.salt || !config?.hash) return false;
  if (!isValidPin(pin)) return false;
  if (Number(config.v) >= 2) return verifyPinHash(pin, config);
  return equalHashes(await hashPinLegacy(String(pin), config.salt), config.hash);
}

export function pinLockoutRemaining(config) {
  return lockoutRemaining(config);
}

export async function registerPinFailure(config) {
  if (!config) return config;
  const next = { ...config, ...nextFailureState(config) };
  await saveLockConfig(next);
  return next;
}

export async function clearPinFailures(config) {
  if (!config) return config;
  if (!config.failedAttempts && !config.lockedUntil) return config;
  const next = { ...config, failedAttempts: 0, lockedUntil: 0 };
  await saveLockConfig(next);
  return next;
}

export async function upgradeLockConfig(pin, config) {
  if (!config) return config;
  const currentIterations = Number(config.iterations) || 0;
  if (Number(config.v) >= 2 && currentIterations >= PBKDF2_ITERATIONS)
    return config;
  const next = await createLockConfig(pin, config.biometric);
  await saveLockConfig(next);
  return next;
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
  if (Platform.OS === "web" || isDesktopApp())
    return { success: false, error: "not_available" };
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel,
      disableDeviceFallback: true,
    });
    return {
      success: Boolean(result?.success),
      error: String(result?.error || ""),
      warning: String(result?.warning || ""),
    };
  } catch (error) {
    return {
      success: false,
      error: String(error?.message || error || "unknown"),
    };
  }
}
