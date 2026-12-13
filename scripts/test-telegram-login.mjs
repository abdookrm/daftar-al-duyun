import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import worker from "../cloudflare/telegram-worker/src/index.js";

class MemoryKV {
  constructor(entries = []) {
    this.map = new Map(entries);
  }
  async get(key) {
    return this.map.get(key) ?? null;
  }
  async put(key, value) {
    this.map.set(key, String(value));
  }
  async delete(key) {
    this.map.delete(key);
  }
  async list({ prefix = "", limit = 1000 } = {}) {
    return {
      keys: [...this.map.keys()]
        .filter((key) => key.startsWith(prefix))
        .sort()
        .slice(0, limit)
        .map((name) => ({ name })),
    };
  }
}

const BOT_TOKEN = "123456:login-test-token";
const state = "login_state_1234567890";
const env = {
  BOT_TOKEN,
  BOT_USERNAME: "abdooledgerbot",
  APP_ORIGIN: "https://app.test",
  KV: new MemoryKV(),
};

const loginUser = (overrides = {}) => {
  const user = {
    id: 987654321,
    first_name: "Test",
    last_name: "User",
    username: "test_user",
    photo_url: "https://t.me/i/userpic/320/test.jpg",
    auth_date: Math.floor(Date.now() / 1000),
    ...overrides,
  };
  const dataCheckString = Object.entries(user)
    .filter(([key]) => key !== "hash")
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHash("sha256").update(BOT_TOKEN).digest();
  user.hash = createHmac("sha256", secret)
    .update(dataCheckString)
    .digest("hex");
  return user;
};

const post = (path, body) =>
  new Request(`https://worker.test${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

let response = await worker.fetch(
  new Request("https://worker.test/api/health", {
    headers: { origin: "app://bundle" },
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal(
  response.headers.get("access-control-allow-origin"),
  "app://bundle",
);

response = await worker.fetch(
  new Request("https://worker.test/api/link/start", {
    method: "OPTIONS",
    headers: {
      origin: "app://bundle",
      "access-control-request-method": "POST",
      "access-control-request-headers": "content-type",
    },
  }),
  env,
);
assert.equal(response.status, 204);
assert.equal(
  response.headers.get("access-control-allow-origin"),
  "app://bundle",
);

response = await worker.fetch(
  new Request(
    `https://worker.test/auth/telegram?state=${state}&return=${encodeURIComponent("daftaralduyun://auth/telegram")}`,
  ),
  env,
);
assert.equal(response.status, 200);
const loginPage = await response.text();
assert.match(loginPage, /telegram-widget/);
assert.match(
  loginPage,
  /data-auth-url="\/api\/auth\/telegram\/callback\?state=/,
);
assert.doesNotMatch(loginPage, /data-onauth/);
const loginCsp = response.headers.get("content-security-policy") || "";
assert.doesNotMatch(loginCsp, /unsafe-eval/);
assert.match(loginCsp, /script-src 'self' https:\/\/telegram\.org/);

response = await worker.fetch(
  post("/api/auth/telegram", { state, user: loginUser() }),
  env,
);
assert.equal(response.status, 200);
const login = await response.json();
assert.equal(login.ok, true);
assert.match(login.redirect, /^daftaralduyun:\/\/auth\/telegram\?/);
const redirect = new URL(login.redirect);
const code = redirect.searchParams.get("tg_login_code");
assert.match(code, /^[a-f0-9]{64}$/);

response = await worker.fetch(
  post("/api/auth/telegram/exchange", {
    code,
    deviceId: "device-1",
    platform: "android",
    appVersion: "1.4.0",
  }),
  env,
);
assert.equal(response.status, 200);
const exchange = await response.json();
assert.match(exchange.token, /^[a-f0-9]{64}$/);
assert.equal(exchange.account.id, "987654321");
assert.equal(exchange.linkedChat, false);

response = await worker.fetch(
  new Request("https://worker.test/api/account/me", {
    headers: { authorization: `Bearer ${exchange.token}` },
  }),
  env,
);
assert.equal(response.status, 200);
const me = await response.json();
assert.equal(me.account.username, "test_user");
assert.equal(me.linkedChat, false);

await env.KV.put(
  "device:linked-device-token",
  JSON.stringify({
    chatId: "987654321",
    userId: "987654321",
    firstName: "Test",
    username: "test_user",
    expiresAt: Date.now() + 60_000,
  }),
);
const linkedState = "linked_state_1234567890";
response = await worker.fetch(
  new Request(
    `https://worker.test/auth/telegram?state=${linkedState}&return=${encodeURIComponent("daftaralduyun://auth/telegram")}`,
  ),
  env,
);
assert.equal(response.status, 200);
response = await worker.fetch(
  post("/api/auth/telegram", { state: linkedState, user: loginUser() }),
  env,
);
assert.equal(response.status, 200);
const linkedCode = new URL((await response.json()).redirect).searchParams.get(
  "tg_login_code",
);
response = await worker.fetch(
  post("/api/auth/telegram/exchange", { code: linkedCode }),
  env,
);
assert.equal(response.status, 200);
const linkedExchange = await response.json();
assert.equal(linkedExchange.linkedChat, true);
assert.equal(linkedExchange.deviceToken, "linked-device-token");
assert.equal(linkedExchange.chat.chatId, "987654321");

response = await worker.fetch(
  post("/api/auth/telegram/exchange", { code }),
  env,
);
assert.equal(response.status, 401);

response = await worker.fetch(
  new Request(
    `https://worker.test/auth/telegram?state=${state}&return=${encodeURIComponent("daftaralduyun://auth/telegram")}`,
  ),
  env,
);
assert.equal(response.status, 200);
const tampered = loginUser({ username: "tampered" });
tampered.hash = "00".repeat(32);
response = await worker.fetch(
  post("/api/auth/telegram", { state, user: tampered }),
  env,
);
assert.equal(response.status, 401);

const callbackState = "callback_state_1234567890";
response = await worker.fetch(
  new Request(
    `https://worker.test/auth/telegram?state=${callbackState}&return=${encodeURIComponent("daftaralduyun://auth/telegram")}`,
  ),
  env,
);
assert.equal(response.status, 200);
const callbackUser = loginUser();
const callbackQuery = new URLSearchParams({
  ...callbackUser,
  state: callbackState,
});
response = await worker.fetch(
  new Request(
    `https://worker.test/api/auth/telegram/callback?${callbackQuery.toString()}`,
  ),
  env,
);
assert.equal(response.status, 302);
const callbackRedirect = new URL(response.headers.get("location"));
assert.equal(callbackRedirect.protocol, "daftaralduyun:");
const callbackCode = callbackRedirect.searchParams.get("tg_login_code");
assert.match(callbackCode, /^[a-f0-9]{64}$/);
response = await worker.fetch(
  post("/api/auth/telegram/exchange", { code: callbackCode }),
  env,
);
assert.equal(response.status, 200);

response = await worker.fetch(
  new Request(
    `https://worker.test/auth/telegram?state=${state}&return=${encodeURIComponent("https://evil.test/callback")}`,
  ),
  env,
);
assert.equal(response.status, 400);

response = await worker.fetch(post("/api/account/logout", {}), {
  ...env,
  KV: env.KV,
});
assert.equal(response.status, 200);

console.log(
  "ok - Telegram Login Widget verification, exchange, session, and replay protection",
);
