import { Platform, Linking } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { assertStateIntegrity } from "./state.js";
import { redactBackupState } from "./cloud-core.js";
import { readSecret, writeSecret, deleteSecret } from "./secret-store.js";

const TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";
const API_URL = "https://api.dropboxapi.com/2";
const CONTENT_URL = "https://content.dropboxapi.com/2";
const SESSION_KEY = "daftar-al-duyun.dropbox-session";
const PKCE_KEY = "daftar-al-duyun.dropbox-pkce";
const APP_KEY_SECRET = "daftar-al-duyun.dropbox-app-key";
const FOLDER = "/backups";
const SCOPES = [
  "account_info.read",
  "files.metadata.read",
  "files.content.read",
  "files.content.write",
].join(" ");

export const dropboxEnvAppKey = String(
  Constants.expoConfig?.extra?.dropboxAppKey ||
    process.env.EXPO_PUBLIC_DROPBOX_APP_KEY ||
    "",
).trim();

export async function getDropboxAppKey() {
  if (dropboxEnvAppKey) return dropboxEnvAppKey;
  return String((await readSecret(APP_KEY_SECRET)) || "").trim();
}

export async function setDropboxAppKey(value) {
  const key = String(value || "").trim();
  if (key) await writeSecret(APP_KEY_SECRET, key);
  else await deleteSecret(APP_KEY_SECRET);
  return key;
}

const base64Url = (value) =>
  String(value || "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

const randomVerifier = async () => {
  const bytes = await Crypto.getRandomBytesAsync(64);
  return Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("");
};

const challengeFor = async (verifier) =>
  base64Url(
    await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      verifier,
      { encoding: Crypto.CryptoEncoding.BASE64 },
    ),
  );

export const dropboxRedirectUri = () => {
  if (Platform.OS === "web" && typeof location !== "undefined") {
    if (location.protocol === "https:" || location.protocol === "http:")
      return `${location.origin}${location.pathname || "/"}`;
  }
  return "daftaralduyun://dropbox";
};

const openUrl = async (url) => {
  if (Platform.OS === "web" && typeof location !== "undefined") {
    location.assign(url);
    return;
  }
  const bridge = globalThis.daftarDesktop;
  if (bridge?.openExternal) {
    await bridge.openExternal(url);
    return;
  }
  await Linking.openURL(url);
};

const parseParams = (url) => {
  const text = String(url || "");
  const index = text.indexOf("?");
  return new URLSearchParams(index >= 0 ? text.slice(index + 1) : "");
};

const readPending = async () => {
  const raw = await readSecret(PKCE_KEY);
  if (!raw) return null;
  try {
    const pending = JSON.parse(raw);
    return pending?.verifier ? pending : null;
  } catch (error) {
    return null;
  }
};

const readSession = async () => {
  const raw = await readSecret(SESSION_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    return session?.refreshToken ? session : null;
  } catch (error) {
    return null;
  }
};

const sessionListeners = new Set();

export function subscribeDropboxSession(listener) {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

const notifySession = (session) => {
  for (const listener of sessionListeners) {
    try {
      listener(session);
    } catch (error) {}
  }
};

const saveSession = async (session) => {
  await writeSecret(SESSION_KEY, JSON.stringify(session));
  notifySession(session);
  return session;
};

const requestToken = async (params) => {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
  });
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch (error) {
    payload = null;
  }
  if (!response.ok || !payload?.access_token)
    throw new Error(
      payload?.error_description ||
        payload?.error ||
        `تعذّر الاتصال بـ Dropbox (HTTP ${response.status}).`,
    );
  return payload;
};

const sessionFromToken = (token, account) => ({
  accessToken: String(token.access_token || ""),
  refreshToken: String(token.refresh_token || ""),
  expiresAt:
    Date.now() + Math.max(60, Number(token.expires_in) || 14400) * 1000,
  account: {
    name: String(account?.name?.display_name || ""),
    email: String(account?.email || ""),
  },
});

export const currentDropboxAccount = async () => {
  const session = await readSession();
  return session?.account || null;
};

export async function beginDropboxAuth() {
  const appKey = await getDropboxAppKey();
  if (!appKey)
    throw new Error(
      "أضف مفتاح Dropbox أولًا في ملف .env باسم EXPO_PUBLIC_DROPBOX_APP_KEY أو من إعدادات Dropbox.",
    );
  const verifier = await randomVerifier();
  const challenge = await challengeFor(verifier);
  const state = Crypto.randomUUID();
  const redirectUri = dropboxRedirectUri();
  await writeSecret(
    PKCE_KEY,
    JSON.stringify({ verifier, state, redirectUri, at: Date.now() }),
  );
  const params = new URLSearchParams({
    client_id: appKey,
    response_type: "code",
    code_challenge: challenge,
    code_challenge_method: "S256",
    redirect_uri: redirectUri,
    token_access_type: "offline",
    scope: SCOPES,
    state,
  });
  await openUrl(`https://www.dropbox.com/oauth2/authorize?${params.toString()}`);
  return { redirectUri };
}

let authInFlight = null;

const performDropboxAuth = async (url) => {
  const params = parseParams(url);
  const code = params.get("code");
  if (!code) {
    if (params.get("error"))
      throw new Error(
        params.get("error_description") || params.get("error"),
      );
    return null;
  }
  const pending = await readPending();
  if (!pending) {
    const existing = await readSession();
    if (existing) return existing;
    throw new Error(
      "انتهت جلسة ربط Dropbox. اضغط «ربط Dropbox» من جديد.",
    );
  }
  if (pending.state && params.get("state") !== pending.state)
    throw new Error("استجابة Dropbox غير مطابقة. أعد المحاولة.");
  const appKey = await getDropboxAppKey();
  const token = await requestToken({
    grant_type: "authorization_code",
    code,
    client_id: appKey,
    code_verifier: pending.verifier,
    redirect_uri: pending.redirectUri || dropboxRedirectUri(),
  });
  const account = await getCurrentAccount(token.access_token);
  const session = await saveSession(sessionFromToken(token, account));
  await deleteSecret(PKCE_KEY);
  return session;
};

export function completeDropboxAuth(url) {
  if (!authInFlight) {
    authInFlight = performDropboxAuth(url).finally(() => {
      authInFlight = null;
    });
  }
  return authInFlight;
}

export async function completeDropboxAuthFromCurrentUrl() {
  if (Platform.OS !== "web" || typeof location === "undefined") return null;
  const url = location.href;
  if (!/[?&](code|error)=/.test(url)) return null;
  try {
    return await completeDropboxAuth(url);
  } finally {
    const clean = `${location.origin}${location.pathname}${location.hash || ""}`;
    if (typeof history !== "undefined" && history.replaceState)
      history.replaceState({}, "", clean);
  }
}

export async function completeDropboxAuthFromInitialUrl() {
  if (Platform.OS === "web") return null;
  const url = await Linking.getInitialURL();
  return url ? completeDropboxAuth(url) : null;
}

const refreshAccessToken = async () => {
  const session = await readSession();
  if (!session)
    throw new Error("اربط حساب Dropbox أولًا من الإعدادات.");
  const token = await requestToken({
    grant_type: "refresh_token",
    refresh_token: session.refreshToken,
    client_id: await getDropboxAppKey(),
  });
  const next = {
    ...session,
    accessToken: String(token.access_token || ""),
    expiresAt:
      Date.now() + Math.max(60, Number(token.expires_in) || 14400) * 1000,
  };
  await saveSession(next);
  return next.accessToken;
};

const accessToken = async () => {
  const session = await readSession();
  if (!session)
    throw new Error("اربط حساب Dropbox أولًا من الإعدادات.");
  if (session.accessToken && session.expiresAt > Date.now() + 60000)
    return session.accessToken;
  return refreshAccessToken();
};

const api = async (path, body, attempt = 0) => {
  const token = await accessToken();
  const response = await fetch(`${API_URL}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body ?? null),
  });
  if (response.status === 401 && attempt === 0) {
    await refreshAccessToken();
    return api(path, body, 1);
  }
  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch (error) {
    payload = null;
  }
  if (!response.ok)
    throw new Error(
      payload?.error_summary ||
        payload?.error_description ||
        `Dropbox HTTP ${response.status}`,
    );
  return payload;
};

const content = async (path, arg, body, attempt = 0) => {
  const token = await accessToken();
  const response = await fetch(`${CONTENT_URL}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Dropbox-API-Arg": JSON.stringify(arg),
      ...(body == null ? null : { "Content-Type": "application/json" }),
    },
    body,
  });
  if (response.status === 401 && attempt === 0) {
    await refreshAccessToken();
    return content(path, arg, body, 1);
  }
  if (!response.ok) {
    const text = await response.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch (error) {
      payload = null;
    }
    throw new Error(
      payload?.error_summary ||
        payload?.error_description ||
        `Dropbox HTTP ${response.status}`,
    );
  }
  return response;
};

export async function getCurrentAccount(token) {
  const bearer = token || (await accessToken());
  const response = await fetch(`${API_URL}/users/get_current_account`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${bearer}`,
      "Content-Type": "application/json",
    },
    body: "null",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      payload?.error_summary || `Dropbox HTTP ${response.status}`,
    );
  return payload;
}

const backupName = () => {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `daftar-al-duyun-db-${stamp}.json`;
};

const ensureFolder = async () => {
  try {
    await api("files/create_folder_v2", { path: FOLDER, autorename: false });
  } catch (error) {
    if (!/exists|conflict/i.test(String(error?.message || ""))) throw error;
  }
};

export async function uploadDropboxBackup(state) {
  assertStateIntegrity(state);
  await ensureFolder();
  const name = backupName();
  const payload = await content(
    "files/upload",
    {
      path: `${FOLDER}/${name}`,
      mode: "add",
      autorename: true,
      mute: false,
      strict_conflict: false,
    },
    JSON.stringify(redactBackupState(state)),
  );
  return payload.json();
}

export async function listDropboxBackups() {
  try {
    let payload = await api("files/list_folder", {
      path: FOLDER,
      recursive: false,
      include_deleted: false,
    });
    const entries = Array.isArray(payload?.entries) ? [...payload.entries] : [];
    while (payload?.has_more && payload.cursor) {
      payload = await api("files/list_folder/continue", {
        cursor: payload.cursor,
      });
      if (Array.isArray(payload?.entries)) entries.push(...payload.entries);
    }
    return entries
      .filter(
        (entry) =>
          entry?.[".tag"] === "file" && /\.json$/i.test(String(entry.name)),
      )
      .sort((a, b) =>
        String(b.server_modified || "").localeCompare(
          String(a.server_modified || ""),
        ),
      );
  } catch (error) {
    if (/not_found/i.test(String(error?.message || ""))) return [];
    throw error;
  }
}

export async function downloadDropboxBackup(path) {
  const response = await content("files/download", { path });
  return response.text();
}

export async function disconnectDropbox() {
  try {
    const token = await accessToken();
    await fetch(`${API_URL}/auth/token/revoke`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (error) {}
  await deleteSecret(SESSION_KEY);
  await deleteSecret(PKCE_KEY);
  notifySession(null);
}

export { readSession as readDropboxSession };
