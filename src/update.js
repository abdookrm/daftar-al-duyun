import * as FS from "expo-file-system/legacy";
import Constants from "expo-constants";

const REPO = "abdookrm/daftar-al-duyun";
const CURRENT_RELEASE_TAG =
  Constants.expoConfig?.extra?.releaseTag ||
  Constants.expoConfig?.version ||
  "1.0.1";
const STATE_URI = `${FS.documentDirectory}update-state.json`;
const API_URI = `https://api.github.com/repos/${REPO}/releases/latest`;

const versionNumber = (tag) => {
  const match = String(tag || "").match(/(\d+(?:\.\d+)*)/);
  return match ? match[1].split(".").map(Number) : [];
};

const isNewer = (candidate, current) => {
  const candidateLegacy = /^v\d+$/i.test(String(candidate || ""));
  const currentLegacy = /^v\d+$/i.test(String(current || ""));
  if (currentLegacy && !candidateLegacy) return true;
  if (!currentLegacy && candidateLegacy) return false;
  const a = versionNumber(candidate);
  const b = versionNumber(current);
  if (!a.length || !b.length) return String(candidate) !== String(current);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const left = a[i] || 0;
    const right = b[i] || 0;
    if (left !== right) return left > right;
  }
  return false;
};

async function readState() {
  try {
    return JSON.parse(await FS.readAsStringAsync(STATE_URI));
  } catch (e) {
    return {};
  }
}

async function writeState(state) {
  try {
    await FS.writeAsStringAsync(STATE_URI, JSON.stringify(state));
  } catch (e) {
    // The update check must never affect the rest of the app.
  }
}

export async function checkForUpdate() {
  try {
    const response = await fetch(API_URI, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) return null;
    const release = await response.json();
    const tag = release?.tag_name;
    if (!tag || !isNewer(tag, CURRENT_RELEASE_TAG)) return null;

    const state = await readState();
    if (state.lastNotifiedTag === tag) return null;
    await writeState({ ...state, lastNotifiedTag: tag });

    return {
      tag,
      name: release.name || tag,
      notes: release.body || "",
      url: release.html_url,
    };
  } catch (e) {
    return null;
  }
}

export async function listReleases() {
  try {
    const response = await fetch(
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
