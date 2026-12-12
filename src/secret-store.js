import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { sanitizeStateForStorage } from "./secret-sanitize.js";
import { STORAGE_NAMESPACE, scopedKey } from "./build-info.js";

export { sanitizeStateForStorage };

export const TELEGRAM_TOKEN_KEY = scopedKey(
  "daftar-al-duyun.telegram-token",
);
export const TELEGRAM_DEVICE_TOKEN_KEY = scopedKey(
  "daftar-al-duyun.telegram-device-token",
);
export const TELEGRAM_ACCOUNT_TOKEN_KEY = scopedKey(
  "daftar-al-duyun.telegram-account-token",
);
const WEB_PREFIX = "daftar-al-duyun:secret:";

const webStorage = () => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch (error) {
    return null;
  }
};

const WEB_DB = `daftar-al-duyun-secrets:${STORAGE_NAMESPACE}`;
const WEB_STORE = "keys";
const WEB_KEY_ID = `web-secrets:${STORAGE_NAMESPACE}`;

const bytesToBase64 = (bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};

const base64ToBytes = (value) => {
  const binary = atob(String(value || ""));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const openWebKeyDb = () =>
  new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("تخزين المفاتيح الآمن غير متاح في هذا المتصفح."));
      return;
    }
    const request = indexedDB.open(WEB_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(WEB_STORE))
        request.result.createObjectStore(WEB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const webKey = async () => {
  if (!globalThis.crypto?.subtle) return null;
  const db = await openWebKeyDb();
  const existing = await new Promise((resolve, reject) => {
    const tx = db.transaction(WEB_STORE, "readonly");
    const request = tx.objectStore(WEB_STORE).get(WEB_KEY_ID);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  if (existing) return existing;
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  await new Promise((resolve, reject) => {
    const tx = db.transaction(WEB_STORE, "readwrite");
    const request = tx.objectStore(WEB_STORE).put(key, WEB_KEY_ID);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
  return key;
};

const encryptWebSecret = async (key, text) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(String(text)),
  );
  return JSON.stringify({
    v: 1,
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(data)),
  });
};

const decryptWebSecret = async (key, raw) => {
  const payload = JSON.parse(String(raw || ""));
  if (payload?.v !== 1) return null;
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(payload.iv) },
    key,
    base64ToBytes(payload.data),
  );
  return new TextDecoder().decode(plain);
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
      const raw = webStorage()?.getItem(`${WEB_PREFIX}${key}`) ?? null;
      if (!raw) return null;
      const cryptoKey = await webKey();
      if (!cryptoKey) return null;
      const plain = await decryptWebSecret(cryptoKey, raw).catch(() => null);
      if (plain != null) return plain;
      let envelope = false;
      try {
        envelope = JSON.parse(raw)?.v === 1;
      } catch (error) {}
      if (envelope) return null;
      // Migrate legacy plaintext secrets on first read.
      await writeSecret(key, raw).catch(() => {});
      return raw;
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
    await bridge.secureStore.set(key, String(value ?? ""));
    return;
  }
  if (Platform.OS === "web") {
    const storage = webStorage();
    if (!storage) throw new Error("تعذّر حفظ السر في هذا المتصفح.");
    const cryptoKey = await webKey();
    if (!cryptoKey)
      throw new Error("التخزين الآمن غير متاح في هذا المتصفح.");
    storage.setItem(
      `${WEB_PREFIX}${key}`,
      await encryptWebSecret(cryptoKey, String(value ?? "")),
    );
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
  if (existing && !stored)
    await writeSecret(TELEGRAM_TOKEN_KEY, existing).catch(() => {});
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
    await writeSecret(TELEGRAM_DEVICE_TOKEN_KEY, existing).catch(() => {});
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

export async function persistTelegramAccountToken(token) {
  if (String(token || "").trim())
    await writeSecret(TELEGRAM_ACCOUNT_TOKEN_KEY, String(token));
  else await deleteSecret(TELEGRAM_ACCOUNT_TOKEN_KEY);
}

export async function readTelegramAccountToken() {
  return (await readSecret(TELEGRAM_ACCOUNT_TOKEN_KEY)) || "";
}
