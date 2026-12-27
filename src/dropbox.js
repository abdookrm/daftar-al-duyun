import { Platform, Linking } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as FileSystem from "expo-file-system/legacy";
import { assertStateIntegrity } from "./state.js";
import { redactBackupState } from "./cloud-core.js";
import { encryptBackupState } from "./backup-crypto.js";
import { readSecret, writeSecret, deleteSecret } from "./secret-store.js";
import { isExperimentalMacFeatureDisabled } from "./experimental";
import { scopedKey } from "./build-info.js";
import { fetchWithTimeout, LONG_TIMEOUT_MS } from "./net.js";
import { uploadCommitArg } from "./sync/dropbox-write-mode.js";

const assertDropboxEnabled = () => {
  if (isExperimentalMacFeatureDisabled("dropbox"))
    throw new Error("Dropbox معطّل في النسخة التجريبية لنظام macOS.");
};

const TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";
const API_URL = "https://api.dropboxapi.com/2";
const CONTENT_URL = "https://content.dropboxapi.com/2";
const SESSION_KEY = scopedKey("daftar-al-duyun.dropbox-session");
const PKCE_KEY = scopedKey("daftar-al-duyun.dropbox-pkce");
const APP_KEY_SECRET = scopedKey("daftar-al-duyun.dropbox-app-key");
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
  const bridge = globalThis.daftarDesktop;
  if (bridge?.openExternal) {
    await bridge.openExternal(url);
    return;
  }
  if (Platform.OS === "web" && typeof location !== "undefined") {
    location.assign(url);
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
  const response = await fetchWithTimeout(TOKEN_URL, {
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
  assertDropboxEnabled();
  const appKey = await getDropboxAppKey();
  if (!appKey)
    throw new Error(
      "خدمة Dropbox غير مهيأة في هذا الإصدار. حدّث التطبيق ثم حاول مرة أخرى.",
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
  await openUrl(
    `https://www.dropbox.com/oauth2/authorize?${params.toString()}`,
  );
  return { redirectUri };
}

let authInFlight = null;

const performDropboxAuth = async (url) => {
  const params = parseParams(url);
  const code = params.get("code");
  if (!code) {
    if (params.get("error"))
      throw new Error(params.get("error_description") || params.get("error"));
    return null;
  }
  const pending = await readPending();
  if (!pending) {
    const existing = await readSession();
    if (existing) return existing;
    throw new Error("انتهت جلسة ربط Dropbox. اضغط «ربط Dropbox» من جديد.");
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
  assertDropboxEnabled();
  if (!authInFlight) {
    authInFlight = performDropboxAuth(url).finally(() => {
      authInFlight = null;
    });
  }
  return authInFlight;
}

export async function completeDropboxAuthFromCurrentUrl() {
  assertDropboxEnabled();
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
  assertDropboxEnabled();
  if (Platform.OS === "web") return null;
  const url = await Linking.getInitialURL();
  return url ? completeDropboxAuth(url) : null;
}

const refreshAccessToken = async () => {
  const session = await readSession();
  if (!session) throw new Error("اربط حساب Dropbox أولًا من الإعدادات.");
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
  if (!session) throw new Error("اربط حساب Dropbox أولًا من الإعدادات.");
  if (session.accessToken && session.expiresAt > Date.now() + 60000)
    return session.accessToken;
  return refreshAccessToken();
};

const api = async (path, body, attempt = 0) => {
  try {
    const token = await accessToken();
    const response = await fetchWithTimeout(`${API_URL}/${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body ?? null),
    });
    if (response.status === 401 && attempt === 0) {
      await refreshAccessToken();
      return await api(path, body, 1);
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
  } catch (error) {
    if (attempt < 2 && retryable(error)) {
      await sleep(1000 * (attempt + 1));
      return await api(path, body, attempt + 1);
    }
    throw error;
  }
};

const content = async (
  path,
  arg,
  body,
  attempt = 0,
  contentType = "application/json",
  extraHeaders = null,
) => {
  try {
    const token = await accessToken();
    const response = await fetchWithTimeout(
      `${CONTENT_URL}/${path}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Dropbox-API-Arg": JSON.stringify(arg),
          ...(body == null ? null : { "Content-Type": contentType }),
          ...extraHeaders,
        },
        body,
      },
      LONG_TIMEOUT_MS,
    );
    if (response.status === 401 && attempt === 0) {
      await refreshAccessToken();
      return await content(path, arg, body, 1, contentType, extraHeaders);
    }
    if (!response.ok) {
      const text = await response.text();
      let payload = null;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch (error) {
        payload = null;
      }
      const plain = String(text || "")
        .trim()
        .slice(0, 180);
      const failure = new Error(
        payload?.error_summary ||
          payload?.error_description ||
          `Dropbox HTTP ${response.status} (${path})${plain ? `: ${plain}` : ""}`,
      );
      failure.httpStatus = response.status;
      failure.httpPath = String(path);
      failure.errorSummary = String(payload?.error_summary || "");
      failure.requestId = String(
        response.headers?.get?.("x-dropbox-request-id") || "",
      );
      failure.bodyPreview = String(text || "").slice(0, 300);
      throw failure;
    }
    return response;
  } catch (error) {
    if (attempt < 2 && retryable(error)) {
      await sleep(1000 * (attempt + 1));
      return await content(
        path,
        arg,
        body,
        attempt + 1,
        contentType,
        extraHeaders,
      );
    }
    throw error;
  }
};

const MAX_SINGLE_UPLOAD_BYTES = 100 * 1024 * 1024;
const UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;

const uploadLargeFile = async (path, text, { mode = "add", rev } = {}) => {
  if (Platform.OS !== "web" || typeof TextEncoder === "undefined") return null;
  if (text.length <= MAX_SINGLE_UPLOAD_BYTES / 4) return null;
  const bytes = new TextEncoder().encode(text);
  if (bytes.length <= MAX_SINGLE_UPLOAD_BYTES) return null;
  const commit = uploadCommitArg(path, { mode, rev });
  const start = await content(
    "files/upload_session/start",
    { close: false },
    bytes.slice(0, UPLOAD_CHUNK_BYTES),
    0,
    "application/octet-stream",
  );
  const sessionId = String((await start.json())?.session_id || "");
  if (!sessionId) throw new Error("تعذّر بدء رفع النسخة الكبيرة إلى Dropbox.");
  let offset = Math.min(UPLOAD_CHUNK_BYTES, bytes.length);
  for (;;) {
    const end = Math.min(offset + UPLOAD_CHUNK_BYTES, bytes.length);
    const chunk = bytes.slice(offset, end);
    if (end >= bytes.length) {
      const finish = await content(
        "files/upload_session/finish",
        { cursor: { session_id: sessionId, offset }, commit },
        chunk,
        0,
        "application/octet-stream",
      );
      return finish.json();
    }
    await content(
      "files/upload_session/append_v2",
      { cursor: { session_id: sessionId, offset }, close: false },
      chunk,
      0,
      "application/octet-stream",
    );
    offset = end;
  }
};

export async function getCurrentAccount(token) {
  assertDropboxEnabled();
  const bearer = token || (await accessToken());
  const response = await fetchWithTimeout(
    `${API_URL}/users/get_current_account`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
      },
      body: "null",
    },
  );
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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const retryable = (error) => {
  const message = String(error?.message || error || "");
  return (
    /fetch failed|stream was reset|NO_ER|network|ECONN|ETIMEDOUT|timed out/i.test(
      message,
    ) || /Dropbox HTTP (429|5\d\d)/.test(message)
  );
};

const dropboxError = (status, text, path = "") => {
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch (error) {
    payload = null;
  }
  const detail =
    payload?.error_summary ||
    payload?.error_description ||
    `Dropbox HTTP ${status}`;
  return new Error(path ? `${detail} (${path})` : detail);
};

const DOWNLOAD_STALL_MS = 90000;
const DOWNLOAD_CHUNK_BYTES = 256 * 1024;

const downloadChunked = async (path, arg, size, onProgress) => {
  const total = Number(size) || 0;
  if (total <= DOWNLOAD_CHUNK_BYTES) return null;
  const chunks = [];
  let loaded = 0;
  while (loaded < total) {
    const end = Math.min(loaded + DOWNLOAD_CHUNK_BYTES, total) - 1;
    const response = await content(path, arg, null, 0, "application/json", {
      Range: `bytes=${loaded}-${end}`,
    });
    if (response.status === 200) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      onProgress?.({ loaded: bytes.length, total: bytes.length });
      return new TextDecoder().decode(bytes);
    }
    if (response.status !== 206) {
      const failure = new Error("تعذّر استئناف تنزيل الحالة من Dropbox.");
      failure.httpStatus = response.status;
      failure.httpPath = "files/download";
      failure.details = { range: `${loaded}-${end}/${total}`, path };
      throw failure;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (!bytes.length) {
      const failure = new Error("تعذّر تنزيل الحالة من Dropbox.");
      failure.httpPath = "files/download";
      failure.details = { reason: "empty_chunk", range: `${loaded}/${total}` };
      throw failure;
    }
    chunks.push(bytes);
    loaded += bytes.length;
    onProgress?.({ loaded, total });
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(bytes);
};

const contentText = async (path, arg, attempt = 0, onProgress, size = 0) => {
  if (Platform.OS === "web" || typeof XMLHttpRequest === "undefined") {
    const response = await content(path, arg);
    const total =
      Number(response.headers.get("content-length")) || Number(size) || 0;
    if (
      response.body?.getReader &&
      total > 0 &&
      typeof TextDecoder !== "undefined"
    ) {
      const reader = response.body.getReader();
      const chunks = [];
      let loaded = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value?.length) {
          chunks.push(value);
          loaded += value.length;
          onProgress?.({ loaded, total });
        }
      }
      const bytes = new Uint8Array(loaded);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      onProgress?.({ loaded, total });
      return new TextDecoder().decode(bytes);
    }
    onProgress?.({ loaded: total || 1, total: total || 1 });
    return response.text();
  }
  if (typeof TextDecoder !== "undefined") {
    const chunked = await downloadChunked(path, arg, size, onProgress).catch(
      (error) => {
        if (/Range|range|416|206/i.test(String(error?.message || "")))
          return null;
        throw error;
      },
    );
    if (chunked != null) return chunked;
  }
  const token = await accessToken();
  try {
    return await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let total = Number(size) || 0;
      let lastActivity = Date.now();
      let stalled = false;
      let settled = false;
      const cleanup = () => clearInterval(stallTimer);
      const fail = (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      };
      const stallTimer = setInterval(() => {
        if (Date.now() - lastActivity < DOWNLOAD_STALL_MS) return;
        stalled = true;
        xhr.abort();
        fail(
          new Error(
            "توقف تنزيل الحالة. تحقق من اتصال الإنترنت ثم أعد المحاولة.",
          ),
        );
      }, 5000);
      xhr.open("POST", `${CONTENT_URL}/${path}`);
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      xhr.setRequestHeader("Dropbox-API-Arg", JSON.stringify(arg));
      xhr.responseType = "text";
      xhr.onreadystatechange = () => {
        if (xhr.readyState < 2 || total > 0) return;
        const header = Number(xhr.getResponseHeader("Content-Length"));
        if (header > 0) total = header;
      };
      xhr.onprogress = (event) => {
        lastActivity = Date.now();
        if (event.lengthComputable && event.total > 0) total = event.total;
        if (event.loaded > 0)
          onProgress?.({ loaded: event.loaded, total: total || 0 });
      };
      xhr.onload = async () => {
        cleanup();
        if (settled) return;
        if (xhr.status === 401 && attempt === 0) {
          try {
            await refreshAccessToken();
            const text = await contentText(path, arg, 1, onProgress, size);
            settled = true;
            resolve(text);
          } catch (error) {
            fail(error);
          }
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          fail(dropboxError(xhr.status, xhr.responseText, path));
          return;
        }
        const finalTotal = total || Number(size) || 0;
        onProgress?.({ loaded: finalTotal || 1, total: finalTotal || 1 });
        settled = true;
        resolve(xhr.responseText);
      };
      xhr.onerror = () => fail(new Error("fetch failed"));
      xhr.onabort = () => {
        if (stalled) return;
        fail(new Error("تم إلغاء تنزيل الحالة."));
      };
      xhr.send();
    });
  } catch (error) {
    if (attempt < 2 && retryable(error)) {
      await sleep(1000 * (attempt + 1));
      return contentText(path, arg, attempt + 1, onProgress, size);
    }
    throw error;
  }
};

const uploadNative = async (arg, json, attempt = 0, onProgress) => {
  const token = await accessToken();
  const dir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!dir) throw new Error("تعذّر تجهيز ملف النسخة الاحتياطية.");
  const uri = `${dir}dropbox-upload-${Date.now()}-${Math.random()
    .toString(16)
    .slice(2)}.json`;
  await FileSystem.writeAsStringAsync(uri, json);
  try {
    const url = `${CONTENT_URL}/files/upload`;
    const options = {
      httpMethod: "POST",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        Authorization: `Bearer ${token}`,
        "Dropbox-API-Arg": JSON.stringify(arg),
        "Content-Type": "application/octet-stream",
      },
    };
    const result =
      onProgress && FileSystem.createUploadTask
        ? await FileSystem.createUploadTask(url, uri, options, (data) => {
            if (Number(data?.totalBytesExpectedToSend) > 0)
              onProgress({
                loaded: Number(data.totalBytesSent) || 0,
                total: Number(data.totalBytesExpectedToSend) || 0,
              });
          }).uploadAsync()
        : await FileSystem.uploadAsync(url, uri, options);
    if (!result) {
      const failure = new Error("تعذّر رفع الملف إلى Dropbox.");
      failure.httpPath = "files/upload";
      failure.details = { reason: "no_response", bytes: String(json).length };
      throw failure;
    }
    if (result.status === 401 && attempt === 0) {
      await refreshAccessToken();
      return uploadNative(arg, json, 1, onProgress);
    }
    if (result.status < 200 || result.status >= 300) {
      const failure = dropboxError(result.status, result.body, arg?.path);
      failure.httpStatus = result.status;
      failure.httpPath = String(arg?.path || "");
      failure.requestId = String(
        result.headers?.["x-dropbox-request-id"] ||
          result.headers?.["X-Dropbox-Request-Id"] ||
          "",
      );
      failure.bodyPreview = String(result.body || "").slice(0, 300);
      throw failure;
    }
    return JSON.parse(result.body || "{}");
  } catch (error) {
    if (attempt < 2 && retryable(error)) {
      await sleep(1000 * (attempt + 1));
      return uploadNative(arg, json, attempt + 1, onProgress);
    }
    throw error;
  } finally {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
};

const uploadFetch = async (arg, json, onProgress) => {
  onProgress?.({ loaded: 0, total: 1 });
  const response = await content(
    "files/upload",
    arg,
    json,
    0,
    "application/octet-stream",
  );
  const payload = await response.json();
  onProgress?.({ loaded: 1, total: 1 });
  return payload;
};

export async function uploadDropboxBackup(state, { pin = "" } = {}) {
  assertDropboxEnabled();
  assertStateIntegrity(state);
  const name = backupName();
  const arg = {
    path: `${FOLDER}/${name}`,
    mode: "add",
    autorename: true,
    mute: false,
    strict_conflict: false,
  };
  const encrypted = await encryptBackupState(redactBackupState(state), pin, {
    salt: Crypto.getRandomBytes(16),
    nonce: Crypto.getRandomBytes(24),
    compress: true,
  });
  const json = JSON.stringify(encrypted);
  try {
    await ensureFolder();
    if (Platform.OS === "web" || !FileSystem.uploadAsync)
      return await uploadFetch(arg, json);
    try {
      return await uploadNative(arg, json);
    } catch (error) {
      if (
        !/unavailable|not available|not supported|unsupported|upload failed/i.test(
          String(error?.message || ""),
        )
      )
        throw error;
      return await uploadFetch(arg, json);
    }
  } catch (error) {
    if (retryable(error))
      throw new Error(
        "تعذّر رفع النسخة إلى Dropbox. تحقق من اتصال الإنترنت ثم أعد المحاولة.",
      );
    throw error;
  }
}

export async function listDropboxBackups() {
  assertDropboxEnabled();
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

export async function downloadDropboxBackup(
  path,
  { onProgress, size = 0 } = {},
) {
  assertDropboxEnabled();
  return contentText("files/download", { path }, 0, onProgress, size);
}

export async function deleteDropboxBackup(path) {
  assertDropboxEnabled();
  const target = String(path || "").trim();
  if (!target) throw new Error("مسار النسخة الاحتياطية غير صالح.");
  try {
    return await api("files/delete_v2", { path: target });
  } catch (error) {
    if (/not_found|not found/i.test(String(error?.message || ""))) {
      return { metadata: { is_deleted: true } };
    }
    throw error;
  }
}

export async function disconnectDropbox() {
  try {
    const token = await accessToken();
    await fetchWithTimeout(`${API_URL}/auth/token/revoke`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (error) {}
  await deleteSecret(SESSION_KEY);
  await deleteSecret(PKCE_KEY);
  notifySession(null);
}

const uploadOnce = async (path, text, { mode, rev, onProgress }) => {
  const large = await uploadLargeFile(path, text, { mode, rev });
  if (large) {
    onProgress?.({ loaded: 1, total: 1 });
    return large;
  }
  const arg = uploadCommitArg(path, { mode, rev });
  if (Platform.OS !== "web" && FileSystem.uploadAsync) {
    try {
      return await uploadNative(arg, text, 0, onProgress);
    } catch (error) {
      // Some Android HTTP stacks send a body Dropbox rejects as malformed
      // (400). The fetch path uploads the same bytes correctly.
      if (Number(error?.httpStatus) !== 400) throw error;
      return await uploadFetch(arg, text, onProgress);
    }
  }
  return await uploadFetch(arg, text, onProgress);
};

const metadataOrNull = async (path) => {
  try {
    return await api("files/get_metadata", { path });
  } catch (error) {
    if (/not_found|not found|409/i.test(String(error?.message || "")))
      return null;
    return null;
  }
};

const isStaleWrite = (error) =>
  Number(error?.httpStatus) === 409 ||
  /conflict|not_found|not found|invalid_request|revision/i.test(
    String(error?.message || ""),
  );

export const dropboxTransport = {
  list: (path, { recursive = true } = {}) =>
    api("files/list_folder", {
      path,
      recursive,
      include_deleted: false,
      include_mounted_folders: false,
      limit: 2000,
    }),
  listContinue: (cursor) => api("files/list_folder/continue", { cursor }),
  download: async (path, { onProgress, size = 0 } = {}) =>
    contentText("files/download", { path }, 0, onProgress, size),
  upload: async (path, text, { mode = "add", rev, onProgress } = {}) => {
    try {
      return await uploadOnce(path, text, { mode, rev, onProgress });
    } catch (error) {
      if (String(mode) !== "update" || !isStaleWrite(error)) throw error;
      // The rev the app remembered is older than the file on Dropbox (another
      // device wrote, or the file was replaced). Re-read the metadata and try
      // once more with the rev the server reports.
      const meta = await metadataOrNull(path);
      return await uploadOnce(path, text, {
        mode: meta?.rev ? "update" : "add",
        rev: meta?.rev,
        onProgress,
      });
    }
  },
  delete: (path) => api("files/delete_v2", { path }),
  getMetadata: (path) => metadataOrNull(path),
  createFolder: async (path) => {
    try {
      return await api("files/create_folder_v2", {
        path,
        autorename: false,
      });
    } catch (error) {
      if (/exists|conflict/i.test(String(error?.message || ""))) return null;
      throw error;
    }
  },
};

export { readSession as readDropboxSession };
