import { Platform } from "react-native";
import * as FS from "expo-file-system/legacy";

const DIR = FS.documentDirectory || "";
const prefix = (ledgerId) => `sync-${String(ledgerId || "ledger")}`;

const webStore = () => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch (error) {
    return null;
  }
};

const readFile = async (name) => {
  if (!DIR) return null;
  const info = await FS.getInfoAsync(`${DIR}${name}`).catch(() => null);
  if (!info?.exists) return null;
  return FS.readAsStringAsync(`${DIR}${name}`);
};

const writeFile = async (name, text) => {
  if (!DIR) return false;
  const path = `${DIR}${name}`;
  const temp = `${path}.tmp`;
  await FS.writeAsStringAsync(temp, text);
  await FS.deleteAsync(path, { idempotent: true });
  await FS.moveAsync({ from: temp, to: path });
  return true;
};

const removeFile = async (name) => {
  if (!DIR) return;
  await FS.deleteAsync(`${DIR}${name}`, { idempotent: true }).catch(() => {});
};

export const outboxStorageKey = (ledgerId) => `${prefix(ledgerId)}-outbox.json`;
export const syncMetaStorageKey = (ledgerId) => `${prefix(ledgerId)}-meta.json`;

export const readSyncJson = async (ledgerId, name) => {
  if (Platform.OS === "web") {
    const storage = webStore();
    if (!storage) return null;
    try {
      return JSON.parse(storage.getItem(name) || "null");
    } catch (error) {
      return null;
    }
  }
  const text = await readFile(name).catch(() => null);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
};

export const writeSyncJson = async (ledgerId, name, value) => {
  const text = JSON.stringify(value);
  if (Platform.OS === "web") {
    const storage = webStore();
    if (!storage) return false;
    storage.setItem(name, text);
    return true;
  }
  return writeFile(name, text);
};

export const removeSyncJson = async (ledgerId, name) => {
  if (Platform.OS === "web") {
    webStore()?.removeItem(name);
    return;
  }
  await removeFile(name);
};

export const readOutbox = (ledgerId) =>
  readSyncJson(ledgerId, outboxStorageKey(ledgerId));

export const writeOutbox = (ledgerId, value) =>
  writeSyncJson(ledgerId, outboxStorageKey(ledgerId), value);

export const readSyncMeta = (ledgerId) =>
  readSyncJson(ledgerId, syncMetaStorageKey(ledgerId));

export const writeSyncMeta = (ledgerId, value) =>
  writeSyncJson(ledgerId, syncMetaStorageKey(ledgerId), value);
