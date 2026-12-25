import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import { getDeviceInfo } from "./update.js";
import { readSecret, writeSecret } from "./secret-store.js";
import { telegramWorkerUrl } from "./telegram-worker.js";
import { STORAGE_NAMESPACE, scopedKey } from "./build-info.js";
import { localeOf } from "./i18n.js";
import { fetchWithTimeout } from "./net.js";

const INSTALL_ID_KEY = "daftar-al-duyun.install-id";
const PING_KEY = "daftar-al-duyun.install-ping";
const PING_INTERVAL_MS = 24 * 60 * 60 * 1000;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]"]);

const skipWebTelemetry = () => {
  if (Platform.OS !== "web") return false;
  const host = String(globalThis.location?.hostname || "").toLowerCase();
  return Boolean(globalThis.navigator?.webdriver) || LOOPBACK_HOSTS.has(host);
};

const hex = (bytes) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const newInstallId = () => hex(Crypto.getRandomBytes(24));

const localKey = (key) => `${STORAGE_NAMESPACE}:install:${key}`;
const secretKey = (key) => scopedKey(key);

const readLocal = (key) => {
  try {
    return globalThis.localStorage?.getItem(localKey(key)) || "";
  } catch (error) {
    return "";
  }
};

const writeLocal = (key, value) => {
  try {
    globalThis.localStorage?.setItem(localKey(key), String(value));
  } catch (error) {}
};

const readInstallValue = async (key) => {
  const stored = String((await readSecret(secretKey(key))) || "");
  return stored || readLocal(key);
};

const writeInstallValue = async (key, value) => {
  writeLocal(key, value);
  await writeSecret(secretKey(key), String(value));
};

const platformKey = (device = {}) => {
  const value = String(device.platform || Platform.OS || "").toLowerCase();
  if (value === "win32") return "windows";
  if (value === "darwin") return "macos";
  return value;
};

export const installEnvironment = (device = {}) => {
  const platform = platformKey(device);
  if (platform === "windows")
    return device.portable ? "windows-portable" : "windows-setup";
  if (platform === "linux") {
    if (device.flatpak) return "linux-flatpak";
    const packageType = String(device.packageType || "").toLowerCase();
    if (["appimage", "deb", "rpm"].includes(packageType))
      return `linux-${packageType}`;
    return "linux-other";
  }
  if (platform === "android") return "android";
  if (platform === "ios") return "ios";
  if (platform === "web") return "web";
  if (platform === "macos") return "macos";
  return platform || "unknown";
};

const ensureInstallId = async () => {
  let installId = String((await readInstallValue(INSTALL_ID_KEY)) || "");
  if (!/^[a-f0-9]{32,64}$/.test(installId)) {
    installId = newInstallId();
    await writeInstallValue(INSTALL_ID_KEY, installId);
  }
  return installId;
};

const deviceTelemetry = (device, installId, chatId) => ({
  installId,
  environment: installEnvironment(device),
  channel: device.channel || device.identity?.channel || "stable",
  distribution: device.distribution || device.identity?.distribution || "",
  platform: device.platform || Platform.OS || "",
  arch: device.arch || "",
  packageType: device.packageType || device.identity?.packageType || "",
  version: device.appVersion || "",
  chatId: /^\d{1,32}$/.test(String(chatId || "")) ? String(chatId) : "",
  versionCode: device.versionCode || device.identity?.versionCode || 0,
  buildId: device.buildId || device.identity?.buildId || "",
  identitySource:
    device.identity?.identitySource ||
    (device.buildId ? "manifest" : "runtime"),
  locale: localeOf(device.lang || "ar"),
});

export async function trackInstall({
  workerUrl = "",
  lang = "ar",
  chatId = "",
  force = false,
} = {}) {
  try {
    if (skipWebTelemetry()) return null;
    const device = { ...(await getDeviceInfo()), lang };
    const installId = await ensureInstallId();
    const lastPing = Number(await readInstallValue(PING_KEY)) || 0;
    if (!force && Date.now() - lastPing < PING_INTERVAL_MS) return null;
    const body = JSON.stringify({
      ...deviceTelemetry(device, installId, chatId),
      identity: device.identity || null,
    });
    const web = Platform.OS === "web";
    const response = await fetchWithTimeout(
      `${telegramWorkerUrl(workerUrl)}/api/install`,
      {
        method: "POST",
        // A no-cors text/plain request avoids a CORS preflight when the app is
        // served from localhost or a packaged desktop origin. The Worker only
        // needs the JSON body, not a readable response.
        mode: web ? "no-cors" : "cors",
        headers: {
          "content-type": web ? "text/plain;charset=UTF-8" : "application/json",
        },
        body,
        cache: "no-store",
      },
    );
    if (!web && !response.ok) return null;
    await writeInstallValue(PING_KEY, String(Date.now()));
    return web ? null : response.json().catch(() => null);
  } catch (error) {
    // Installation counts are optional telemetry and must never affect startup.
    return null;
  }
}

export async function trackDeveloperEvent({
  workerUrl = "",
  event = "",
  chatId = "",
  account = null,
} = {}) {
  if (!["dropbox.link", "dropbox.unlink"].includes(String(event))) return null;
  try {
    if (skipWebTelemetry()) return null;
    const device = await getDeviceInfo();
    const installId = await ensureInstallId();
    const payload = {
      ...deviceTelemetry(device, installId, chatId),
      type: event,
      event,
      accountName: String(account?.name || "").slice(0, 120),
      accountEmail: String(account?.email || "").slice(0, 160),
    };
    const web = Platform.OS === "web";
    const response = await fetchWithTimeout(
      `${telegramWorkerUrl(workerUrl)}/api/developer/event`,
      {
        method: "POST",
        mode: web ? "no-cors" : "cors",
        headers: {
          "content-type": web ? "text/plain;charset=UTF-8" : "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      },
    );
    if (!web && !response.ok) return null;
    return web ? null : response.json().catch(() => null);
  } catch (error) {
    return null;
  }
}
