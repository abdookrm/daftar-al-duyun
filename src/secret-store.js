import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { sanitizeStateForStorage } from "./secret-sanitize.js";

export { sanitizeStateForStorage };

export const TELEGRAM_TOKEN_KEY = "daftar-al-duyun.telegram-token";
export const TELEGRAM_DEVICE_TOKEN_KEY =
  "daftar-al-duyun.telegram-device-token";
const WEB_PREFIX = "daftar-al-duyun:secret:";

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

export async function readSecret(key) {
  const bridge = desktopBridge();
  if (bridge?.secureStore?.get) {
    try {
      return (await bridge.secureStore.get(key)) ?? null;
    } catch (error) {
      return null;
    }
  }
  if (Platform.OS === "web") {
    try {
      return webStorage()?.getItem(`${WEB_PREFIX}${key}`) ?? null;
    } catch (error) {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch (error) {
    return null;
  }
}

export async function writeSecret(key, value) {
  const bridge = desktopBridge();
  if (bridge?.secureStore?.set) {
    try {
      await bridge.secureStore.set(key, String(value ?? ""));
    } catch (error) {}
    return;
  }
  if (Platform.OS === "web") {
    try {
      webStorage()?.setItem(`${WEB_PREFIX}${key}`, String(value ?? ""));
    } catch (error) {}
    return;
  }
  await SecureStore.setItemAsync(key, String(value ?? ""));
}

export async function deleteSecret(key) {
  const bridge = desktopBridge();
  if (bridge?.secureStore?.delete) {
    try {
      await bridge.secureStore.delete(key);
    } catch (error) {}
    return;
  }
  if (Platform.OS === "web") {
    try {
      webStorage()?.removeItem(`${WEB_PREFIX}${key}`);
    } catch (error) {}
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function hydrateTelegramToken(state) {
  if (!state) return state;
  const cloud = state.settings?.cloud || {};
  const existing = String(cloud.telegramToken || "");
  const stored = await readSecret(TELEGRAM_TOKEN_KEY);
  if (existing && !stored) await writeSecret(TELEGRAM_TOKEN_KEY, existing);
  const token = existing || stored;
  if (!token) return state;
  return {
    ...state,
    settings: {
      ...state.settings,
      cloud: { ...(state.settings?.cloud || {}), telegramToken: token },
    },
  };
}

export async function persistTelegramToken(token) {
  if (String(token || "").trim())
    await writeSecret(TELEGRAM_TOKEN_KEY, String(token));
  else await deleteSecret(TELEGRAM_TOKEN_KEY);
}

export async function hydrateTelegramDeviceToken(state) {
  if (!state) return state;
  const cloud = { ...(state.settings?.cloud || {}) };
  delete cloud.telegramToken;
  const existing = String(cloud.telegramDeviceToken || "");
  const stored = await readSecret(TELEGRAM_DEVICE_TOKEN_KEY);
  if (existing && !stored)
    await writeSecret(TELEGRAM_DEVICE_TOKEN_KEY, existing);
  await deleteSecret(TELEGRAM_TOKEN_KEY);
  const token = existing || stored;
  return {
    ...state,
    settings: {
      ...state.settings,
      cloud: token ? { ...cloud, telegramDeviceToken: token } : cloud,
    },
  };
}

export async function persistTelegramDeviceToken(token) {
  if (String(token || "").trim())
    await writeSecret(TELEGRAM_DEVICE_TOKEN_KEY, String(token));
  else await deleteSecret(TELEGRAM_DEVICE_TOKEN_KEY);
}
