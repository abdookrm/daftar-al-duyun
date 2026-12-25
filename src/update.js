import * as FS from "expo-file-system/legacy";
import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { isNewerVersion, selectReleaseAssets } from "./update-core.js";
import { fetchWithTimeout } from "./net.js";
import {
  BUILD_CHANNEL,
  BUILD_ID,
  STORAGE_NAMESPACE,
  buildIdentity,
  storageName,
} from "./build-info.js";

const REPO = "abdookrm/daftar-al-duyun";
const CURRENT_RELEASE_TAG =
  Constants.expoConfig?.extra?.releaseTag ||
  Constants.expoConfig?.version ||
  "1.0.1";
const STATE_URI = `${FS.documentDirectory || ""}${storageName("update-state.json")}`;
const STATE_KEY = `${STORAGE_NAMESPACE}:update-state:v1`;
const API_URI = `https://api.github.com/repos/${REPO}/releases/latest`;
const API_RELEASES_URI = `https://api.github.com/repos/${REPO}/releases?per_page=20`;
const webStorage = () => {
  try {
    return typeof globalThis !== "undefined" ? globalThis.localStorage : null;
  } catch (error) {
    return null;
  }
};

const releaseFromApi = (release) => ({
  tag: release?.tag_name,
  name: release?.name || release?.tag_name,
  notes: release?.body || "",
  body: release?.body || "",
  url: release?.html_url,
  date: release?.published_at || release?.created_at || "",
  assets: Array.isArray(release?.assets) ? release.assets : [],
});

async function fetchLatestRelease() {
  try {
    const response = await fetchWithTimeout(API_URI, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) return null;
    return releaseFromApi(await response.json());
  } catch (e) {
    return null;
  }
}

async function fetchReleaseForChannel(channel) {
  if (channel !== "beta") return fetchLatestRelease();
  try {
    const response = await fetchWithTimeout(API_RELEASES_URI, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) return fetchLatestRelease();
    const releases = await response.json();
    const beta = (Array.isArray(releases) ? releases : []).find(
      (release) => release?.prerelease && !release?.draft,
    );
    return beta ? releaseFromApi(beta) : fetchLatestRelease();
  } catch (e) {
    return fetchLatestRelease();
  }
}

async function fetchReleaseManifest(release) {
  const asset = (release?.assets || []).find(
    (item) => item.name === "release-manifest.json",
  );
  if (!asset?.browser_download_url) return null;
  try {
    const desktop = globalThis.daftarDesktop;
    if (desktop?.fetchUpdateManifest) {
      return await desktop.fetchUpdateManifest(asset.browser_download_url);
    }
    const response = await fetchWithTimeout(asset.browser_download_url, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch (e) {
    return null;
  }
}

async function updateCandidate() {
  const [release, device] = await Promise.all([
    fetchReleaseForChannel(BUILD_CHANNEL),
    getDeviceInfo(),
  ]);
  if (!release?.tag) return { release: null, device, manifest: null };
  const manifest = await fetchReleaseManifest(release);
  return {
    release,
    device,
    manifest,
    selected: selectReleaseAssets(release, device, manifest),
  };
}

async function readState() {
  const store = webStorage();
  if (store) {
    try {
      return JSON.parse(store.getItem(STATE_KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  try {
    return JSON.parse(await FS.readAsStringAsync(STATE_URI));
  } catch (e) {
    return {};
  }
}

async function writeState(state) {
  const store = webStorage();
  if (store) {
    try {
      store.setItem(STATE_KEY, JSON.stringify(state));
    } catch (e) {}
    return;
  }
  try {
    await FS.writeAsStringAsync(STATE_URI, JSON.stringify(state));
  } catch (e) {
    // The update check must never affect the rest of the app.
  }
}

const webArch = async (nav, ua) => {
  try {
    const data = await nav.userAgentData?.getHighEntropyValues?.([
      "architecture",
      "bitness",
    ]);
    if (data?.architecture === "arm")
      return data.bitness === "64" ? "arm64" : "arm";
    if (data?.architecture === "x86")
      return data.bitness === "64" ? "x64" : "x86";
  } catch (e) {}
  if (/arm64|aarch64/i.test(ua)) return "arm64";
  if (/x86_64|Win64|x64|amd64/i.test(ua)) return "x64";
  if (/armv7|arm/i.test(ua)) return "arm";
  return "";
};

const platformLabel = (platform) => {
  const key = String(platform || "").toLowerCase();
  if (key === "win32" || key === "windows") return "Windows";
  if (key === "darwin" || key === "macos" || key === "mac") return "macOS";
  if (key === "linux") return "Linux";
  if (key === "android") return "Android";
  if (key === "ios") return "iOS";
  if (key === "web") return "Web";
  return key || "";
};

export async function getDeviceInfo() {
  const desktop = globalThis.daftarDesktop;
  if (desktop?.isDesktop) {
    let info = null;
    try {
      info = await desktop.appInfo?.();
    } catch (e) {}
    const platform = desktop.platform || info?.platform || "";
    const arch = desktop.arch || info?.arch || "";
    const portable = Boolean(desktop.portable || info?.portable);
    const packageType =
      info?.packageType ||
      desktop.packageType ||
      (portable ? "portable" : "installer");
    return {
      platform,
      platformLabel: platformLabel(platform),
      arch,
      osName: platformLabel(platform),
      osVersion: info?.osVersion || "",
      model: info?.model || "",
      appVersion: CURRENT_RELEASE_TAG,
      buildVersion: info?.version || "",
      desktop: true,
      portable,
      flatpak: Boolean(desktop.flatpak || info?.flatpak),
      packageType,
      distribution: "electron",
      channel: BUILD_CHANNEL,
      buildId: BUILD_ID,
      identity: buildIdentity({
        platform,
        arch,
        packageType,
        distribution: "electron",
        buildId: info?.version || "",
      }),
    };
  }

  if (Platform.OS === "web") {
    const nav = globalThis.navigator || {};
    const ua = String(nav.userAgent || "");
    const osName = /Windows/i.test(ua)
      ? "Windows"
      : /Macintosh|Mac OS X/i.test(ua)
        ? "macOS"
        : /Android/i.test(ua)
          ? "Android"
          : /Linux|X11/i.test(ua)
            ? "Linux"
            : "Web";
    const arch = await webArch(nav, ua);
    return {
      platform: "web",
      platformLabel: "Web",
      arch,
      osName,
      osVersion: "",
      model: nav.userAgentData?.platform || nav.platform || "",
      appVersion: CURRENT_RELEASE_TAG,
      buildVersion: "",
      web: true,
      packageType: "web",
      distribution: "web",
      channel: BUILD_CHANNEL,
      buildId: BUILD_ID,
      identity: buildIdentity({
        platform: "web",
        arch,
        packageType: "web",
        distribution: "web",
      }),
    };
  }

  let supportedArchitectures = [];
  try {
    supportedArchitectures = Array.isArray(Device.supportedCpuArchitectures)
      ? Device.supportedCpuArchitectures
      : [];
  } catch (e) {}
  const model = [Device.manufacturer, Device.modelName]
    .filter(Boolean)
    .join(" ")
    .trim();
  const arch = supportedArchitectures[0] || "";
  const versionCode = Number(
    Constants.nativeBuildVersion ||
      Constants.expoConfig?.android?.versionCode ||
      0,
  );
  const packageType = Platform.OS === "android" ? "apk" : "native";
  return {
    platform: Platform.OS,
    platformLabel: platformLabel(Platform.OS),
    arch,
    supportedArchitectures,
    osName: Device.osName || platformLabel(Platform.OS),
    osVersion: Device.osVersion || String(Platform.Version || ""),
    model: model || Device.deviceName || "",
    appVersion: CURRENT_RELEASE_TAG,
    versionCode,
    buildVersion:
      Constants.nativeBuildVersion ||
      String(Constants.expoConfig?.android?.versionCode || "") ||
      String(Constants.expoConfig?.ios?.buildNumber || ""),
    deviceType: Device.deviceType || "",
    packageType,
    distribution: Platform.OS,
    channel: BUILD_CHANNEL,
    buildId: BUILD_ID,
    identity: buildIdentity({
      platform: Platform.OS,
      arch,
      packageType,
      distribution: Platform.OS,
      versionCode,
    }),
  };
}

export async function checkForUpdateDetails() {
  const { release, device, manifest, selected } = await updateCandidate();
  if (!release?.tag) {
    return { status: "error", current: CURRENT_RELEASE_TAG, device };
  }
  return {
    status: isNewerVersion(release.tag, CURRENT_RELEASE_TAG)
      ? "available"
      : "current",
    current: CURRENT_RELEASE_TAG,
    latest: release.tag,
    release,
    device,
    manifestVersion: manifest?.version || "",
    ...selected,
  };
}

export async function checkForUpdate() {
  try {
    const { release, device, manifest, selected } = await updateCandidate();
    const tag = release?.tag;
    if (!tag || !isNewerVersion(tag, CURRENT_RELEASE_TAG)) return null;

    const state = await readState();
    if (state.lastNotifiedTag === tag) return null;
    await writeState({ ...state, lastNotifiedTag: tag });

    return {
      tag,
      name: release.name || tag,
      notes: release.notes || "",
      url: release.url,
      recommended: selected?.recommended || null,
      platform: selected?.platform || "",
      selectionSource: selected?.selectionSource || "filename",
      sha256: selected?.recommended?.sha256 || "",
      manifestVersion: manifest?.version || "",
      flatpak: Boolean(device.flatpak),
      portable: Boolean(device.portable),
    };
  } catch (e) {
    return null;
  }
}

export async function listReleases() {
  try {
    const response = await fetchWithTimeout(
      `https://api.github.com/repos/${REPO}/releases?per_page=20`,
      {
        headers: { Accept: "application/vnd.github+json" },
      },
    );
    if (!response.ok) return [];
    const releases = await response.json();
    return releases.map((release) => ({
      tag: release.tag_name,
      name: release.name || release.tag_name,
      body: release.body || "",
      url: release.html_url,
      date: release.published_at || release.created_at,
    }));
  } catch (e) {
    return [];
  }
}

export const currentReleaseTag = CURRENT_RELEASE_TAG;
