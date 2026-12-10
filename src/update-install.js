import Constants from "expo-constants";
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
      return t(
        "تم تنزيل التحديث وفتح المثبّت. أكمل التثبيت من نافذة النظام.",
      );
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
      return t(
        "بدأ تنزيل التحديث في المتصفح. افتح الملف بعد اكتمال التنزيل.",
      );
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

const androidInstall = async (url, name, t) => {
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
  const contentUri = await FS.getContentUriAsync(result.uri);
  try {
    await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
      data: contentUri,
      flags: 1,
      type: "application/vnd.android.package-archive",
    });
  } catch (error) {
    throw new Error(
      t(
        "تعذّر فتح مثبّت التطبيق. اسمح بتثبيت التطبيقات من هذا المصدر ثم أعد المحاولة.",
      ),
    );
  }
  return { status: "installer-opened" };
};

export async function downloadAndInstallUpdate({ url, name, t = (v) => v }) {
  if (!isAllowedUpdateUrl(url))
    throw new Error(t("رابط التحديث غير صالح."));

  // Electron runs the web bundle, so Platform.OS is "web" there too. The
  // desktop bridge must be checked first or the installer IPC never runs.
  const desktop = desktopBridge();
  if (desktop?.isDesktop) {
    if (desktop.installUpdate) {
      const result = await desktop.installUpdate({
        url,
        name: safeFileName(name, "update"),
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

  if (Platform.OS === "android") return androidInstall(url, name, t);

  await openUrl(url);
  return { status: "browser-download" };
}

export const updateInstallPlatform = Platform.OS;
export const updatePackageName =
  Constants.expoConfig?.android?.package || "com.abdookrm.debtsledger";
