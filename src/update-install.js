import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { Linking, Platform } from "react-native";

const RELEASE_URL =
  /^https:\/\/github\.com\/abdookrm\/daftar-al-duyun\/releases\/download\//;

export const isAllowedUpdateUrl = (value) =>
  RELEASE_URL.test(String(value || ""));

const safeFileName = (name, fallback) => {
  const base = String(name || fallback)
    .split("/")
    .pop()
    .replace(/[^\w.\-]+/g, "-");
  return base || fallback;
};

const base64ToBytes = (value) => {
  const text = String(value || "").replace(/\s+/g, "");
  if (globalThis.atob) {
    const binary = globalThis.atob(text);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const output = [];
  let buffer = 0;
  let bits = 0;
  for (const char of text) {
    if (char === "=") break;
    const index = alphabet.indexOf(char);
    if (index < 0) continue;
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(output);
};

const hex = (bytes) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

const verifySha256 = async (uri, expected) => {
  const wanted = String(expected || "")
    .trim()
    .toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(wanted))
    throw new Error("بصمة التحديث غير متاحة. لم يتم تثبيت الملف.");
  const FS = await import("expo-file-system/legacy");
  const base64 = await FS.readAsStringAsync(uri, {
    encoding: FS.EncodingType.Base64,
  });
  const digest = await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA256,
    base64ToBytes(base64),
  );
  if (hex(new Uint8Array(digest)) !== wanted)
    throw new Error("بصمة التحديث غير مطابقة. لم يتم تثبيت الملف.");
  return true;
};

const desktopBridge = () => {
  try {
    return globalThis?.daftarDesktop || null;
  } catch (error) {
    return null;
  }
};

const openUrl = async (url) => {
  const desktop = desktopBridge();
  if (desktop?.openExternal) return desktop.openExternal(url);
  await Linking.openURL(url);
};

export const getUpdateInstallTarget = (device = {}) => {
  const desktop = desktopBridge();
  if (desktop?.isDesktop || device.desktop) {
    if (device.flatpak || desktop?.flatpak) return "flatpak";
    const platform = String(
      device.platform || desktop?.platform || "",
    ).toLowerCase();
    if (platform === "win32" || platform === "windows") return "windows";
    if (platform === "linux") return "linux";
    if (platform === "darwin" || platform === "macos") return "macos";
    return "desktop";
  }
  const platform = String(device.platform || Platform.OS || "").toLowerCase();
  if (platform === "android") return "android";
  if (platform === "web" || device.web) return "web";
  return "external";
};

export const updateInstallNotice = (result, asset, t = (value) => value) => {
  const file = result?.file || asset?.name || "";
  switch (result?.status) {
    case "installer-opened":
      if (result?.mode === "appimage")
        return t(
          "تم تنزيل التحديث وتشغيل النسخة الجديدة. استبدل ملف AppImage القديم بالجديد عند الحاجة.",
        );
      if (result?.mode === "dmg")
        return t(
          "تم تنزيل التحديث وفتح ملف DMG. اسحب التطبيق إلى مجلد Applications ثم أعد فتحه.",
        );
      if (result?.mode === "pkg")
        return t("تم تنزيل التحديث وفتح مثبّت macOS. أكمل خطوات التثبيت.");
      if (result?.mode === "zip")
        return t(
          "تم تنزيل التحديث وفتح الأرشيف. استخرج التطبيق واستبدل النسخة القديمة في Applications.",
        );
      if (result?.mode === "rpm" || result?.mode === "deb")
        return t(
          "تم تنزيل الحزمة وبدأ مثبّت النظام. أكمل المصادقة واتبع خطوات التثبيت.",
        );
      return t("تم تنزيل التحديث وفتح المثبّت. أكمل التثبيت من نافذة النظام.");
    case "manual-install-required":
      if (result?.mode === "unverified")
        return t(
          "تم تنزيل التحديث لكن تعذّر التحقق من بصمته. افتح مجلد التنزيل وثبّته يدويًا.",
        );
      if (result?.mode === "rpm" || result?.mode === "deb")
        return t(
          "تم تنزيل الحزمة، لكن لم يبدأ التثبيت التلقائي. افتح مجلد التنزيل وثبّتها يدويًا.",
        );
      return t("تم تنزيل التحديث. افتح مجلد التنزيل وثبّته يدويًا.");
    case "downloaded":
      if (result?.mode === "portable")
        return t(
          "تم تنزيل التحديث إلى {path}. افتح الملف من المجلد لبدء التحديث.",
          { path: file },
        );
      return t("تم تنزيل التحديث إلى {path}.", { path: file });
    case "flatpak-release":
      return t(
        "تم فتح صفحة الإصدار. نزّل حزمة Flatpak ثم ثبّتها من مدير البرامج أو بالأمر flatpak install.",
      );
    case "browser-download":
    default:
      return t("بدأ تنزيل التحديث في المتصفح. افتح الملف بعد اكتمال التنزيل.");
  }
};

const browserDownload = (url) => {
  if (Platform.OS !== "web" || typeof document === "undefined") return false;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return true;
};

const androidInstall = async (url, name, sha256, t) => {
  const FS = await import("expo-file-system/legacy");
  const IntentLauncher = await import("expo-intent-launcher");
  const base = FS.cacheDirectory || FS.documentDirectory;
  if (!base) throw new Error(t("تعذّر تجهيز مجلد التنزيل."));
  const target = `${base}${safeFileName(name, "update.apk")}`;
  try {
    await FS.deleteAsync(target, { idempotent: true });
  } catch (error) {}
  const result = await FS.downloadAsync(url, target);
  if (!result?.uri || (result.status && result.status >= 400))
    throw new Error(t("تعذّر تنزيل التحديث."));
  try {
    await verifySha256(result.uri, sha256);
  } catch (error) {
    await FS.deleteAsync(result.uri, { idempotent: true }).catch(() => {});
    throw error;
  }
  const contentUri = await FS.getContentUriAsync(result.uri);
  try {
    await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
      data: contentUri,
      flags: 1,
      type: "application/vnd.android.package-archive",
    });
  } catch (error) {
    return {
      status: "manual-install-required",
      file: result.uri,
      uri: result.uri,
      mimeType: "application/vnd.android.package-archive",
      mode: "apk",
    };
  }
  return {
    status: "installer-opened",
    file: result.uri,
    uri: result.uri,
    mimeType: "application/vnd.android.package-archive",
  };
};

export async function downloadAndInstallUpdate({
  url,
  name,
  sha256 = "",
  t = (v) => v,
}) {
  if (!isAllowedUpdateUrl(url)) throw new Error(t("رابط التحديث غير صالح."));

  // Electron runs the web bundle, so Platform.OS is "web" there too. The
  // desktop bridge must be checked first or the installer IPC never runs.
  const desktop = desktopBridge();
  if (desktop?.isDesktop) {
    if (desktop.installUpdate) {
      const result = await desktop.installUpdate({
        url,
        name: safeFileName(name, "update"),
        sha256,
      });
      return result || { status: "installer-opened" };
    }
    await desktop.openExternal?.(url);
    return { status: "browser-download" };
  }

  if (Platform.OS === "web") {
    if (!browserDownload(url)) await openUrl(url);
    return { status: "browser-download" };
  }

  if (Platform.OS === "android") return androidInstall(url, name, sha256, t);

  await openUrl(url);
  return { status: "browser-download" };
}

export const updateInstallPlatform = Platform.OS;
export const updatePackageName =
  Constants.expoConfig?.android?.package || "com.abdookrm.debtsledger";

export async function openUpdateDownloadFolder(result = {}) {
  const desktop = desktopBridge();
  if (desktop?.showUpdateFile) {
    try {
      const opened = await desktop.showUpdateFile();
      if (opened) return { ok: true, target: "desktop" };
    } catch (error) {}
  }

  const target = String(result?.uri || result?.file || "");
  if (!target) return { ok: false, reason: "missing-file" };

  if (Platform.OS === "android" || Platform.OS === "ios") {
    try {
      const Sharing = await import("expo-sharing");
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(target, {
          mimeType: result?.mimeType || "application/octet-stream",
          dialogTitle: result?.dialogTitle || "Open update file",
        });
        return { ok: true, target: "share" };
      }
    } catch (error) {
      return { ok: false, reason: "unsupported" };
    }
  }

  if (Platform.OS === "web") return { ok: false, reason: "web" };
  return { ok: false, reason: "unsupported" };
}
