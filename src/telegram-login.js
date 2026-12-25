import { Linking, Platform } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { requireTelegramWorkerUrl } from "./telegram-worker.js";
import { fetchWithTimeout } from "./net.js";
import {
  deleteSecret,
  persistTelegramAccountToken,
  readSecret,
  readTelegramAccountToken,
  writeSecret,
} from "./secret-store.js";

export const TELEGRAM_LOGIN_RETURN = "daftaralduyun://auth/telegram";
const LOGIN_STATE_KEY = "daftar-al-duyun.telegram-login-state";
const LOGIN_CODE_PARAM = "tg_login_code";
const LOGIN_STATE_PARAM = "tg_login_state";

const randomState = () =>
  Array.from(Crypto.getRandomBytes(24), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

const request = async (workerUrl, path, options = {}) => {
  const response = await fetchWithTimeout(
    `${requireTelegramWorkerUrl(workerUrl)}${path}`,
    options,
  );
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.ok)
    throw new Error(
      String(payload?.error || "").trim() ||
        "تعذّر الاتصال بخادم حساب تيليجرام.",
    );
  return payload;
};

export const telegramLoginReturnUrl = () => {
  if (Platform.OS !== "web" || globalThis.daftarDesktop)
    return TELEGRAM_LOGIN_RETURN;
  if (typeof window === "undefined") return TELEGRAM_LOGIN_RETURN;
  return `${window.location.origin}${window.location.pathname}`;
};

export async function beginTelegramLogin(workerUrl) {
  const state = randomState();
  await writeSecret(LOGIN_STATE_KEY, state);
  const url = new URL(`${requireTelegramWorkerUrl(workerUrl)}/auth/telegram`);
  url.searchParams.set("state", state);
  url.searchParams.set("return", telegramLoginReturnUrl());
  if (Platform.OS === "web" && typeof window !== "undefined") {
    if (globalThis.daftarDesktop) window.open(url.toString(), "_blank");
    else window.location.assign(url.toString());
    return { state, url: url.toString() };
  }
  await Linking.openURL(url.toString());
  return { state, url: url.toString() };
}

export async function completeTelegramLogin(workerUrl, { code, state }) {
  const expected = String((await readSecret(LOGIN_STATE_KEY)) || "").trim();
  if (!expected || expected !== String(state || "").trim())
    throw new Error("جلسة تسجيل الدخول غير مطابقة. أعد المحاولة من التطبيق.");
  const payload = await request(workerUrl, "/api/auth/telegram/exchange", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      code: String(code || "").trim(),
      deviceId: String(Constants.sessionId || ""),
      platform: Platform.OS,
      appVersion: String(Constants.expoConfig?.version || ""),
    }),
  });
  await persistTelegramAccountToken(payload.token);
  await deleteSecret(LOGIN_STATE_KEY);
  return {
    token: String(payload.token || ""),
    account: payload.account || null,
    linkedChat: Boolean(payload.linkedChat),
    chat: payload.chat || null,
    deviceToken: String(payload.deviceToken || ""),
    expiresAt: Number(payload.expiresAt) || 0,
  };
}

export const readTelegramLoginParams = (url = "") => {
  let params;
  if (url) {
    try {
      params = new URL(url).searchParams;
    } catch (error) {
      return null;
    }
  } else if (Platform.OS === "web" && typeof window !== "undefined") {
    params = new URLSearchParams(window.location.search);
  } else {
    return null;
  }
  const code = String(params.get(LOGIN_CODE_PARAM) || "").trim();
  const state = String(params.get(LOGIN_STATE_PARAM) || "").trim();
  if (!code || !state) return null;
  return { code, state };
};

export const clearWebTelegramLoginParams = () => {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has(LOGIN_CODE_PARAM)) return;
  url.searchParams.delete(LOGIN_CODE_PARAM);
  url.searchParams.delete(LOGIN_STATE_PARAM);
  window.history.replaceState({}, "", url.toString());
};

export async function getTelegramAccount(workerUrl) {
  const token = await readTelegramAccountToken();
  if (!token) return null;
  const payload = await request(workerUrl, "/api/account/me", {
    headers: { authorization: `Bearer ${token}` },
  });
  return {
    account: payload.account || null,
    linkedChat: Boolean(payload.linkedChat),
    chat: payload.chat || null,
  };
}

export async function logoutTelegramAccount(workerUrl) {
  const token = await readTelegramAccountToken();
  if (token)
    await request(workerUrl, "/api/account/logout", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
    }).catch(() => null);
  await persistTelegramAccountToken("");
}
