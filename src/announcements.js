import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { setupNotifications } from "./notifications";
import { readSecret, writeSecret } from "./secret-store";
import { scopedKey } from "./build-info";
import { telegramWorkerUrl } from "./telegram-worker";
import { isExperimentalMacFeatureDisabled } from "./experimental";
import { normalizeLang } from "./i18n.js";
import { fetchWithTimeout } from "./net.js";

const CURSOR_KEY = scopedKey("daftar-al-duyun.announcements.cursor");
const CHECK_KEY = scopedKey("daftar-al-duyun.announcements.checked");
const SEEN_KEY = scopedKey("daftar-al-duyun.announcements.seen");
const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const SEEN_LIMIT = 100;

const localNumber = (key) => {
  try {
    return Number(globalThis.localStorage?.getItem(key)) || 0;
  } catch (error) {
    return 0;
  }
};

const readNumber = async (key) => {
  const value =
    Number(await readSecret(key).catch(() => 0)) || localNumber(key);
  return Number.isFinite(value) && value > 0 ? value : 0;
};

const writeNumber = async (key, value) => {
  const text = String(Math.max(0, Number(value) || 0));
  try {
    globalThis.localStorage?.setItem(key, text);
  } catch (error) {}
  await writeSecret(key, text).catch(() => {});
};

const readSeen = async () => {
  let raw = null;
  try {
    raw = await readSecret(SEEN_KEY);
  } catch (error) {}
  if (!raw) {
    try {
      raw = globalThis.localStorage?.getItem(SEEN_KEY) || null;
    } catch (error) {}
  }
  try {
    const parsed = JSON.parse(raw || "[]");
    return new Set(
      Array.isArray(parsed)
        ? parsed.map((value) => String(value)).filter(Boolean)
        : [],
    );
  } catch (error) {
    return new Set();
  }
};

const writeSeen = async (seen) => {
  const values = [...seen].slice(-SEEN_LIMIT);
  try {
    globalThis.localStorage?.setItem(SEEN_KEY, JSON.stringify(values));
  } catch (error) {}
  await writeSecret(SEEN_KEY, JSON.stringify(values)).catch(() => {});
};

export const fetchAnnouncements = async ({
  workerUrl = "",
  version = "",
  since = 0,
} = {}) => {
  const base = telegramWorkerUrl(workerUrl);
  const url = `${base}/api/notifications?version=${encodeURIComponent(
    String(version || ""),
  )}&since=${Math.max(0, Number(since) || 0)}`;
  const response = await fetchWithTimeout(
    url,
    {
      headers: { accept: "application/json" },
      cache: "no-store",
    },
    10000,
  );
  if (!response.ok) throw new Error("تعذّر جلب الإشعارات");
  const payload = await response.json().catch(() => null);
  return Array.isArray(payload?.announcements) ? payload.announcements : [];
};

const deliverAnnouncement = async (announcement, lang = "ar") => {
  if (isExperimentalMacFeatureDisabled("notifications")) return false;
  const title = normalizeLang(lang) === "ar" ? "إشعار من دفتر الديون" : "Daftar alert";
  const body = String(announcement?.text || "").trim();
  if (!body) return false;

  if (Platform.OS === "web") {
    const BrowserNotification = globalThis.Notification;
    if (!BrowserNotification) return false;
    let permission = BrowserNotification.permission;
    if (permission === "default") {
      try {
        permission = await BrowserNotification.requestPermission();
      } catch (error) {
        permission = "denied";
      }
    }
    if (permission !== "granted") return false;
    try {
      new BrowserNotification(title, {
        body,
        tag: `daftar-${announcement.id || announcement.createdAt}`,
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  await setupNotifications();
  const permission = await Notifications.getPermissionsAsync();
  if (permission.status !== "granted") return false;
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: { announcementId: String(announcement.id || "") },
      sound: "default",
      color: "#15803d",
    },
    trigger: null,
  });
  return true;
};

let inFlight = null;

const runSyncAnnouncements = async ({
  workerUrl = "",
  version = "",
  lang = "ar",
  enabled = true,
  force = false,
  onFallback,
} = {}) => {
  if (!enabled) return [];
  const now = Date.now();
  if (!force) {
    const checked = await readNumber(CHECK_KEY);
    if (now - checked < CHECK_INTERVAL_MS) return [];
  }
  const storedCursor = await readSecret(CURSOR_KEY).catch(() => null);
  const since =
    Number(storedCursor) > 0
      ? Number(storedCursor)
      : Date.now() - 24 * 60 * 60 * 1000;
  let announcements;
  try {
    announcements = await fetchAnnouncements({ workerUrl, version, since });
  } catch (error) {
    return [];
  }
  await writeNumber(CHECK_KEY, now);
  const seen = await readSeen();
  let cursor = since;
  let fallbackShown = false;
  let seenChanged = false;
  for (const announcement of announcements) {
    const key = String(
      announcement?.id ||
        `${announcement?.createdAt || ""}:${announcement?.text || ""}`,
    );
    cursor = Math.max(cursor, Number(announcement.createdAt) || 0);
    if (!key || seen.has(key)) continue;
    const delivered = await deliverAnnouncement(announcement, lang).catch(
      () => false,
    );
    if (!delivered && onFallback && !fallbackShown) {
      fallbackShown = true;
      try {
        onFallback(announcement);
      } catch (error) {}
    }
    seen.add(key);
    seenChanged = true;
  }
  if (seenChanged) await writeSeen(seen);
  if (cursor > since) await writeNumber(CURSOR_KEY, cursor);
  return announcements;
};

export const syncAnnouncements = (options = {}) => {
  if (inFlight) return inFlight;
  inFlight = runSyncAnnouncements(options).finally(() => {
    inFlight = null;
  });
  return inFlight;
};
