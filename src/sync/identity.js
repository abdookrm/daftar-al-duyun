import { readSecret, writeSecret } from "../secret-store.js";

const DEVICE_ID_KEY = "daftar-al-duyun.device-id";
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

const uuid = () =>
  globalThis.crypto?.randomUUID?.() ||
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    return (char === "x" ? value : (value & 0x3) | 0x8).toString(16);
  });

export const newDeviceId = () => `d_${uuid()}`;
export const newLedgerId = () => `l_${uuid()}`;

export const getDeviceId = async () => {
  const stored = String((await readSecret(DEVICE_ID_KEY)) || "").trim();
  if (SAFE_ID.test(stored)) return stored;
  const created = newDeviceId();
  await writeSecret(DEVICE_ID_KEY, created);
  return created;
};

export const ensureSyncIdentity = (state, deviceId) => {
  if (!state || typeof state !== "object") return null;
  const current = state.settings?.sync || {};
  const ledgerId = SAFE_ID.test(String(current.ledgerId || ""))
    ? String(current.ledgerId)
    : newLedgerId();
  const next = {
    ...current,
    ledgerId,
    deviceId: String(deviceId || current.deviceId || ""),
  };
  state.settings = {
    ...(state.settings || {}),
    sync: next,
  };
  return next;
};

export const syncIdentityOf = (state) => {
  const sync = state?.settings?.sync || {};
  if (!SAFE_ID.test(String(sync.ledgerId || ""))) return null;
  if (!SAFE_ID.test(String(sync.deviceId || ""))) return null;
  return { ledgerId: String(sync.ledgerId), deviceId: String(sync.deviceId) };
};

export const updateSyncSettings = (state, patch) => {
  if (!state?.settings?.sync) return state;
  state.settings = {
    ...state.settings,
    sync: { ...state.settings.sync, ...patch },
  };
  return state;
};
