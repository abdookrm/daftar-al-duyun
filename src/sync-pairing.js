import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { scopedKey } from "./build-info.js";

const STORE_KEY = scopedKey("daftar-al-duyun.sync-pairing");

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
    if (!storage) throw new Error("تعذّر حفظ بيانات الاقتران.");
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

const normalize = (value) => {
  if (!value || typeof value !== "object") return null;
  if (value.v !== 1) return null;
  if (value.role !== "host" && value.role !== "guest") return null;
  if (typeof value.pairing !== "string" || !value.pairing) return null;
  return {
    v: 1,
    role: value.role,
    pairing: value.pairing,
    host: String(value.host || ""),
    port: Number(value.port) || 0,
    code: String(value.code || ""),
    deviceName: String(value.deviceName || ""),
    pairedAt: Number(value.pairedAt) || Date.now(),
  };
};

export async function readSyncPairing() {
  try {
    const raw = await readStored();
    if (!raw) return null;
    return normalize(JSON.parse(raw));
  } catch (error) {
    return null;
  }
}

export async function saveSyncPairing(record) {
  const clean = normalize({ ...record, v: 1 });
  if (!clean) throw new Error("بيانات الاقتران غير صالحة.");
  await writeStored(JSON.stringify(clean));
  return clean;
}

export async function clearSyncPairing() {
  await clearStored();
}
