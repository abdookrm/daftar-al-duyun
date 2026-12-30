import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import worker from "../cloudflare/telegram-worker/src/index.js";
import { APP_VERSION } from "../cloudflare/telegram-worker/src/version.js";

const appVersion = JSON.parse(
  readFileSync(new URL("../app.json", import.meta.url), "utf8"),
).expo.version;
assert.equal(APP_VERSION, appVersion);
assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);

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
    const keys = [...this.map.keys()]
      .filter((key) => key.startsWith(prefix))
      .sort()
      .slice(0, limit)
      .map((name) => ({ name }));
    return { keys };
  }
}

const sent = [];
const edits = [];
const webhookCalls = [];
const files = new Map([
  ["stats-file", { file_path: "stats.json" }],
  ["avatar-file", { file_path: "avatar.jpg" }],
]);
const stats = {
  format: "daftar-al-duyun-stats",
  version: 1,
  generatedAt: "2026-12-07T12:00:00.000Z",
  currency: "SDG",
  totals: { net: 1250, owedToMe: 2000, owedByMe: 750 },
  counts: { contacts: 4, debts: 6, payments: 3, openDebts: 5, overdueDebts: 1 },
};

let githubFetches = 0;

globalThis.fetch = async (url, options = {}) => {
  const target = String(url);
  if (target.startsWith("https://api.github.com/repos/")) {
    githubFetches += 1;
    return new Response(
      JSON.stringify([
        {
          tag_name: "1.3.9",
          name: "1.3.9",
          prerelease: false,
          published_at: "2026-12-11T23:00:00Z",
          assets: [
            {
              name: "daftar-al-duyun-1.3.9-arm64-v8a.apk",
              download_count: 12,
            },
            {
              name: "daftar-al-duyun-1.3.9.AppImage",
              download_count: 3,
            },
            { name: "daftar-al-duyun-1.3.9.deb", download_count: 2 },
            { name: "daftar-al-duyun-1.3.9.rpm", download_count: 1 },
            { name: "release-manifest.json", download_count: 7 },
          ],
        },
        {
          tag_name: "1.3.8",
          name: "1.3.8",
          prerelease: false,
          published_at: "2026-12-10T00:00:00Z",
          assets: [{ name: "daftar-al-duyun-1.3.8.apk", download_count: 5 }],
        },
      ]),
      { headers: { "content-type": "application/json" } },
    );
  }
  if (target.includes("/sendDocument")) {
    return new Response(
      JSON.stringify({
        ok: true,
        result: {
          message_id: 99,
          document: { file_id: "db-file", file_name: "db.json" },
        },
      }),
    );
  }
  if (target.includes("/sendMessage")) {
    const body = JSON.parse(options.body || "{}");
    sent.push({
      chatId: String(body.chat_id),
      text: String(body.text),
      reply_markup: body.reply_markup || null,
    });
    return new Response(JSON.stringify({ ok: true, result: {} }));
  }
  if (target.includes("/answerCallbackQuery"))
    return new Response(JSON.stringify({ ok: true, result: true }));
  if (target.includes("/getWebhookInfo"))
    return new Response(
      JSON.stringify({
        ok: true,
        result: {
          url: "https://worker.test/telegram/webhook",
          allowed_updates: ["message"],
        },
      }),
    );
  if (target.includes("/setWebhook")) {
    webhookCalls.push(JSON.parse(options.body || "{}"));
    return new Response(JSON.stringify({ ok: true, result: true }));
  }
  if (target.includes("/editMessageText")) {
    const body = JSON.parse(options.body || "{}");
    edits.push({ chatId: String(body.chat_id), text: String(body.text) });
    return new Response(JSON.stringify({ ok: true, result: {} }));
  }
  if (target.includes("/getUserProfilePhotos"))
    return new Response(
      JSON.stringify({
        ok: true,
        result: { photos: [[{ file_id: "avatar-file" }]] },
      }),
    );
  if (target.includes("/getFile")) {
    const body = JSON.parse(options.body || "{}");
    return new Response(
      JSON.stringify({ ok: true, result: files.get(body.file_id) }),
    );
  }
  if (target.endsWith("/avatar.jpg"))
    return new Response(new Uint8Array([1, 2, 3]), {
      headers: { "content-type": "image/jpeg" },
    });
  if (target.endsWith("/stats.json"))
    return new Response(JSON.stringify(stats));
  return new Response(JSON.stringify({ ok: false, description: target }), {
    status: 404,
  });
};

const env = {
  BOT_TOKEN: "bot-token",
  TELEGRAM_WEBHOOK_SECRET: "hook-secret",
  BOT_USERNAME: "abdooledgerbot",
  APP_ORIGIN: "*",
  DEV_TELEGRAM_USER_ID: "77, 99",
  GITHUB_REPO: "abdookrm/daftar-al-duyun",
  KV: new MemoryKV([
    ["chat:77:device-token", "1"],
    [
      "device:device-token",
      JSON.stringify({ chatId: "77", userId: "77", title: "Test User" }),
    ],
    [
      "msg:77:11",
      JSON.stringify({
        messageId: "11",
        chatId: "77",
        kind: "stats",
        fileId: "stats-file",
        fileName: "daftar-al-duyun-stats-2026-12-07.json",
        date: "1765200000",
      }),
    ],
  ]),
};

let response = await worker.fetch(
  new Request("https://worker.test/api/health"),
  env,
);
assert.equal(response.status, 200);
assert.equal((await response.json()).version, appVersion);

response = await worker.fetch(
  new Request("https://worker.test/api/backup/11", {
    headers: { authorization: "Bearer device-token" },
  }),
  env,
);
assert.equal(response.status, 410);
assert.equal((await response.json()).code, "backup_disabled");
assert.equal(
  response.headers.get("access-control-allow-origin"),
  "https://daftar-telegram-worker.abdookrm.workers.dev",
);

for (const path of [
  "/api/backup",
  "/api/backup/11/extra",
  "/api/backups",
  "/api/backups/11",
  "/api/cloud/v2",
  "/api/cloud/v2/snapshot",
  "/api/beta/backup",
  "/api/beta/backup/11",
  "/api/beta/backups",
  "/api/beta/cloud/v2/snapshot",
]) {
  response = await worker.fetch(
    new Request(`https://worker.test${path}`, {
      headers: { authorization: "Bearer device-token" },
    }),
    env,
  );
  assert.equal(response.status, 410, path);
  assert.equal((await response.json()).code, "backup_disabled", path);
}
const databaseForm = new FormData();
databaseForm.set("kind", "database");
response = await worker.fetch(
  new Request("https://worker.test/api/backup", {
    method: "POST",
    headers: { authorization: "Bearer device-token" },
    body: databaseForm,
  }),
  env,
);
assert.equal(response.status, 410);
assert.equal((await response.json()).code, "backup_disabled");

const webhook = (
  text,
  chatId = 77,
  { fromId = chatId, chatType = "private", updateId = 0 } = {},
) =>
  new Request("https://worker.test/telegram/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-bot-api-secret-token": "hook-secret",
    },
    body: JSON.stringify({
      ...(updateId ? { update_id: updateId } : null),
      message: {
        message_id: 1,
        date: 1765200000,
        chat: { id: chatId, type: chatType },
        from: { id: fromId, first_name: "Test" },
        text,
      },
    }),
  });

const callbackRequest = (
  data,
  chatId = 77,
  { withMessage = true, chatType = "private" } = {},
) =>
  new Request("https://worker.test/telegram/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-bot-api-secret-token": "hook-secret",
    },
    body: JSON.stringify({
      callback_query: {
        id: "callback-1",
        data,
        from: { id: chatId, first_name: "Test" },
        ...(withMessage
          ? {
              message: {
                message_id: 9,
                chat: { id: chatId, type: chatType },
              },
            }
          : {}),
      },
    }),
  });

sent.length = 0;
response = await worker.fetch(webhook("/stats"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.equal(sent[0].chatId, "77");
assert.match(sent[0].text, /إحصائيات دفتر الديون/);
assert.match(sent[0].text, /1,250/);
assert.match(sent[0].text, /الزبائن: 4/);

sent.length = 0;
response = await worker.fetch(webhook("/stats", 88), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /غير مرتبطة/);

sent.length = 0;
response = await worker.fetch(webhook("/help"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /\/stats/);
assert.match(sent[0].text, /\/status/);
assert.match(sent[0].text, /\/link/);
assert.match(sent[0].text, /\/privacy/);
assert.doesNotMatch(sent[0].text, /\/dev/);
assert.doesNotMatch(sent[0].text, /\/backup/);

sent.length = 0;
response = await worker.fetch(webhook("/status"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /حالة دفتر الديون/);
assert.match(sent[0].text, /لم يصل بعد/);
assert.doesNotMatch(sent[0].text, /قاعدة بيانات/);

sent.length = 0;
response = await worker.fetch(webhook("/settings"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /إعدادات الربط/);
assert.match(sent[0].text, /\/app/);

await env.KV.put(
  "miniapp-summary:77",
  JSON.stringify({
    format: "daftar-miniapp-summary",
    version: 1,
    generatedAt: new Date().toISOString(),
    appVersion,
    currency: "SDG",
    counts: {
      contacts: 9,
      debts: 12,
      openDebts: 7,
      settledDebts: 5,
      overdueDebts: 2,
      dueSoonDebts: 1,
      payments: 6,
    },
    totals: {
      owedToMe: 5000,
      owedByMe: 1500,
      net: 3500,
      paymentsIn: 800,
      paymentsOut: 200,
      volume: 1000,
    },
    activity: { lastDebtAt: "", lastPaymentAt: "" },
    backup: {
      provider: "dropbox",
      status: "linked",
      lastBackupAt: new Date().toISOString(),
    },
    notifications: { enabled: true },
  }),
);

sent.length = 0;
response = await worker.fetch(webhook("/stats"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /3,500/);
assert.match(sent[0].text, /الزبائن: 9/);
assert.match(sent[0].text, /مسددة: 5/);

sent.length = 0;
response = await worker.fetch(webhook("/status"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /نسخة Dropbox: ✅/);
assert.match(sent[0].text, /الإشعارات: مفعّلة/);
assert.match(sent[0].text, /المتأخرات: 2/);
assert.doesNotMatch(sent[0].text, /لم يصل بعد/);

sent.length = 0;
response = await worker.fetch(webhook("/link"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /الأجهزة المرتبطة: 1/);
assert.match(sent[0].text, /Test/);

const documentUpdate = (fileName, fileSize = 1024) =>
  new Request("https://worker.test/telegram/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-bot-api-secret-token": "hook-secret",
    },
    body: JSON.stringify({
      message: {
        message_id: 3,
        date: 1765200000,
        chat: { id: 77, type: "private" },
        from: { id: 77, first_name: "Test" },
        document: { file_id: "doc-1", file_name: fileName, file_size: fileSize },
      },
    }),
  });

sent.length = 0;
response = await worker.fetch(
  documentUpdate("daftar-al-duyun-2026-12-07.json"),
  env,
);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /Dropbox/);

sent.length = 0;
response = await worker.fetch(
  documentUpdate("daftar-al-duyun-stats-2026-12-07.json"),
  env,
);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /\/stats/);
const storedDocuments = [...env.KV.map.keys()].filter((key) =>
  key.startsWith("msg:77:"),
);
assert.equal(storedDocuments.length, 1);

sent.length = 0;
response = await worker.fetch(webhook("/dev"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /إحصائيات دفتر الديون/);
assert.match(sent[0].text, /لا توجد بيانات بعد/);
assert.match(sent[0].text, /تنزيلات GitHub/);
assert.match(sent[0].text, /1\.3\.9<\/b>: <b>25<\/b>/);
assert.match(sent[0].text, /الحزم: <b>23<\/b> · فحوصات التحديث: <b>7<\/b>/);
assert.equal(githubFetches, 1);

response = await worker.fetch(
  new Request("https://worker.test/api/install", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      installId: "install-test-1234",
      environment: "linux-rpm",
      channel: "stable",
      distribution: "github",
      platform: "linux",
      arch: "x64",
      packageType: "rpm",
      version: "1.3.6",
      versionCode: 1004011,
      chatId: "77",
      locale: "ar",
    }),
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal((await response.json()).recorded, true);

sent.length = 0;
response = await worker.fetch(webhook("/dev"), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /مسجلة: <b>1<\/b>/);
assert.match(sent[0].text, /نشطة خلال 30 يومًا: <b>1<\/b>/);
assert.match(sent[0].text, /جديدة خلال 30 يومًا: <b>1<\/b>/);
assert.match(sent[0].text, /حسابات مرتبطة بتليجرام: <b>1<\/b>/);
assert.match(sent[0].text, /تثبيتات غير مرتبطة: <b>0<\/b>/);
assert.match(sent[0].text, /Linux \(RPM\): <b>1<\/b> · نشط <b>1<\/b>/);
assert.match(sent[0].text, /1\.3\.6<\/b>: <b>1<\/b> · نشط <b>1<\/b>/);
assert.match(sent[0].text, /linux\/x64<\/code>: <b>1<\/b> · نشط <b>1<\/b>/);
assert.match(sent[0].text, /daftar-al-duyun-1\.3\.9-arm64-v8a\.apk: 12/);
assert.equal(githubFetches, 1);

const now = Date.now();
env.KV.map.set(
  "install:oldinstall1234",
  JSON.stringify({
    environment: "web",
    channel: "stable",
    platform: "web",
    arch: "x64",
    version: "1.3.5",
    firstSeen: now - 40 * 24 * 60 * 60 * 1000,
    lastSeen: now - 31 * 24 * 60 * 60 * 1000,
  }),
);
sent.length = 0;
response = await worker.fetch(webhook("/dev"), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /مسجلة: <b>2<\/b>/);
assert.match(sent[0].text, /نشطة خلال 30 يومًا: <b>1<\/b>/);
assert.match(sent[0].text, /غير نشطة أكثر من 30 يومًا: <b>1<\/b>/);
assert.match(sent[0].text, /جديدة خلال 30 يومًا: <b>1<\/b>/);
assert.match(sent[0].text, /حسابات مرتبطة بتليجرام: <b>1<\/b>/);
assert.match(sent[0].text, /تثبيتات غير مرتبطة: <b>1<\/b>/);

const realFetch = globalThis.fetch;
const staleRepo = env.GITHUB_REPO;
env.KV.map.delete(`dev:github:v2:${staleRepo}`);
env.KV.map.set(
  `dev:github:last:${staleRepo}`,
  JSON.stringify({
    repo: staleRepo,
    fetchedAt: Date.now() - 60_000,
    releases: [
      {
        tag: "1.3.9",
        prerelease: false,
        downloads: 18,
        packageDownloads: 18,
        manifestDownloads: 0,
        otherDownloads: 0,
        assets: [{ name: "daftar-al-duyun-1.3.9.apk", downloads: 18 }],
        assetCount: 1,
      },
    ],
  }),
);
globalThis.fetch = async (url, options = {}) => {
  if (String(url).startsWith("https://api.github.com/repos/"))
    throw new Error("GitHub unavailable");
  return realFetch(url, options);
};
sent.length = 0;
response = await worker.fetch(webhook("/dev"), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /آخر بيانات معروفة/);
assert.match(sent[0].text, /1\.3\.9<\/b>: <b>18<\/b>/);
globalThis.fetch = realFetch;

env.KV.map.set(
  `dev:github:v2:${staleRepo}`,
  JSON.stringify({ repo: staleRepo, fetchedAt: Date.now(), releases: [] }),
);
env.KV.map.delete(`dev:github:last:${staleRepo}`);
globalThis.fetch = async (url, options = {}) => {
  const target = String(url);
  if (target.startsWith("https://api.github.com/repos/"))
    return new Response("{}", { status: 403 });
  if (target.endsWith("/releases.atom"))
    return new Response(
      `<feed><entry><id>tag:github.com,2008:Repository/1/1.4.2</id></entry><entry><id>tag:github.com,2008:Repository/1/1.4.1</id></entry></feed>`,
      { status: 200 },
    );
  if (target.startsWith("https://img.shields.io/github/downloads/"))
    return new Response(
      JSON.stringify({ value: target.includes("1.4.2") ? "19" : "11" }),
      {
        status: 200,
        headers: { "content-type": "application/json" },
      },
    );
  return realFetch(url, options);
};
sent.length = 0;
response = await worker.fetch(webhook("/dev"), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /Shields\.io/);
assert.match(sent[0].text, /1\.4\.2<\/b>: <b>19<\/b>/);
globalThis.fetch = realFetch;

const loopbackInstallId = "install-loopback-1234";
response = await worker.fetch(
  new Request("https://worker.test/api/install", {
    method: "POST",
    headers: {
      "content-type": "text/plain;charset=UTF-8",
      origin: "http://127.0.0.1:4173",
    },
    body: JSON.stringify({
      installId: loopbackInstallId,
      environment: "web",
      platform: "web",
      arch: "x64",
      version: "1.4.2",
    }),
  }),
  env,
);
const loopbackPayload = await response.json();
assert.equal(loopbackPayload.recorded, false);
assert.equal(loopbackPayload.ignored, "loopback");
assert.equal(env.KV.map.has(`install:${loopbackInstallId}`), false);

let rateLimited = false;
for (let index = 0; index < 61; index += 1) {
  response = await worker.fetch(
    new Request("https://worker.test/api/install", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        installId: "install-test-1234",
        environment: "linux-rpm",
        channel: "stable",
        platform: "linux",
        arch: "x64",
        packageType: "rpm",
        version: "1.3.6",
        versionCode: 1004011,
        chatId: "77",
      }),
    }),
    env,
  );
  if (response.status === 429) {
    rateLimited = true;
    break;
  }
}
assert.equal(rateLimited, true);

const installEventKeys = [...env.KV.map.keys()].filter((key) =>
  key.startsWith("analytics:event:"),
);
assert.ok(installEventKeys.length > 0);
assert.ok(
  installEventKeys.some((key) => {
    const event = JSON.parse(env.KV.map.get(key));
    return (
      event.type === "app.install" && event.installId === "install-test-1234"
    );
  }),
);

for (const [version, versionCode] of [
  ["1.3.6", 1004011],
  ["1.4.0", 1004020],
]) {
  response = await worker.fetch(
    new Request("https://worker.test/api/install", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-connecting-ip": "10.9.9.9",
      },
      body: JSON.stringify({
        installId: "install-update-1234",
        environment: "linux-rpm",
        channel: "stable",
        platform: "linux",
        arch: "x64",
        packageType: "rpm",
        version,
        versionCode,
        chatId: "78",
      }),
    }),
    env,
  );
  assert.equal(response.status, 200);
}
assert.ok(
  [...env.KV.map.keys()].some((key) => {
    if (!key.startsWith("analytics:event:")) return false;
    const event = JSON.parse(env.KV.map.get(key));
    return (
      event.type === "app.update" &&
      event.installId === "install-update-1234" &&
      event.previousVersion === "1.3.6" &&
      event.version === "1.4.0"
    );
  }),
);

response = await worker.fetch(
  new Request("https://worker.test/api/developer/event", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "dropbox.link",
      installId: "install-dropbox-1234",
      chatId: "77",
      platform: "android",
      version: "1.4.7",
      accountName: "Dropbox Test",
    }),
  }),
  env,
);
assert.equal(response.status, 200);
assert.ok(
  [...env.KV.map.keys()].some((key) => {
    if (!key.startsWith("analytics:event:")) return false;
    const event = JSON.parse(env.KV.map.get(key));
    return (
      event.type === "dropbox.link" && event.accountName === "Dropbox Test"
    );
  }),
);

const channelEnv = { ...env, DEV_STATS_CHAT_ID: "-100999" };
sent.length = 0;
response = await worker.fetch(
  new Request("https://worker.test/api/developer/event", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type: "dropbox.unlink",
      installId: "install-dropbox-1234",
      chatId: "77",
      accountName: "Dropbox Test",
    }),
  }),
  channelEnv,
);
assert.equal(response.status, 200);
assert.ok(
  sent.some(
    (message) =>
      message.chatId === "-100999" && /فصل Dropbox/.test(message.text),
  ),
);

response = await worker.fetch(
  new Request("https://worker.test/api/developer/error-log", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      log: "Error: backup failed\n    at backup.js:1:1",
      appVersion: "1.4.7",
      platform: "android",
      locale: "ar",
    }),
  }),
  channelEnv,
);
assert.equal(response.status, 200);
const errorLogPayload = await response.json();
assert.equal(errorLogPayload.sent, true);
assert.equal(errorLogPayload.messageId, 99);

response = await worker.fetch(
  new Request("https://worker.test/api/developer/error-log", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ log: "   " }),
  }),
  channelEnv,
);
assert.equal(response.status, 400);

sent.length = 0;
response = await worker.fetch(webhook("/dev", 99), channelEnv);
assert.equal(response.status, 200);
assert.ok(
  sent.some(
    (message) =>
      message.chatId === "-100999" && /ملخص إحصائيات المطور/.test(message.text),
  ),
);

sent.length = 0;
response = await worker.fetch(webhook("/dev", 99), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /إحصائيات دفتر الديون/);
assert.match(sent[0].text, /تحديثات التطبيق/);
assert.match(sent[0].text, /تيليجرام/);
assert.match(sent[0].text, /Dropbox/);
assert.match(sent[0].text, /أحدث التثبيتات/);
assert.equal(githubFetches, 1);

sent.length = 0;
response = await worker.fetch(webhook("/dev", 77, { chatType: "group" }), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 0);

sent.length = 0;
response = await worker.fetch(webhook("/dev", 88), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /الأمر غير متاح/);

sent.length = 0;
response = await worker.fetch(webhook("/backup"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /الأمر غير معروف/);

sent.length = 0;
response = await worker.fetch(webhook("/anything-else"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /\/help/);

sent.length = 0;
response = await worker.fetch(webhook("/stats", 77, { updateId: 501 }), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
sent.length = 0;
response = await worker.fetch(webhook("/stats", 77, { updateId: 501 }), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 0);

sent.length = 0;
response = await worker.fetch(webhook("/notify اختبار الإشعار"), env);
assert.equal(response.status, 200);
const broadcast = sent.find((entry) => /إشعار من مطوّر/.test(entry.text));
assert.ok(broadcast);
const replyButton = broadcast.reply_markup?.inline_keyboard?.[0]?.[0];
assert.match(replyButton?.callback_data || "", /^devreply:/);
const replyAnnouncementId = replyButton.callback_data.slice("devreply:".length);

sent.length = 0;
response = await worker.fetch(
  callbackRequest(`devreply:${replyAnnouncementId}`),
  env,
);
assert.equal(response.status, 200);
assert.ok(
  sent.some(
    (entry) =>
      entry.chatId === "77" && /أرسل ردك على إشعار المطور/.test(entry.text),
  ),
);

sent.length = 0;
response = await worker.fetch(webhook("شكرًا على الإشعار"), env);
assert.equal(response.status, 200);
const developerReply = sent.find(
  (entry) => entry.chatId === "77" && /رد على إشعار المطور/.test(entry.text),
);
assert.ok(developerReply);
assert.match(developerReply.text, /مستخدم تطبيق مدير الديون/);
assert.match(developerReply.text, /tg:\/\/user\?id=77/);
assert.match(developerReply.text, /المعرّف الثابت/);
assert.match(developerReply.text, /الحساب مرتبط بالتطبيق/);
assert.match(developerReply.text, /Linux \(RPM\)/);
assert.match(developerReply.text, /RPM/);
assert.match(developerReply.text, /v1\.3\.6 \(1004011\)/);
assert.match(developerReply.text, /الإنتاج/);
assert.match(developerReply.text, /الإشعار الأصلي/);
assert.match(developerReply.text, /اختبار الإشعار/);
assert.match(developerReply.text, /شكرًا على الإشعار/);
assert.ok(
  sent.some(
    (entry) =>
      entry.chatId === "77" && /تم إرسال ردك إلى المطور/.test(entry.text),
  ),
);

sent.length = 0;
response = await worker.fetch(
  callbackRequest(`devreply:${replyAnnouncementId}`, 77, {
    chatType: "group",
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal(sent.length, 0);

sent.length = 0;
response = await worker.fetch(
  callbackRequest(`devreply:${replyAnnouncementId}`, 88),
  env,
);
assert.equal(response.status, 200);
assert.ok(sent.some((entry) => /أرسل ردك على إشعار المطور/.test(entry.text)));
sent.length = 0;
response = await worker.fetch(webhook("رد من غير مرتبط", 88), env);
assert.equal(response.status, 200);
const unlinkedReply = sent.find(
  (entry) => entry.chatId === "77" && /رد على إشعار المطور/.test(entry.text),
);
assert.ok(unlinkedReply);
assert.match(unlinkedReply.text, /الحساب غير مرتبط بالتطبيق/);
assert.match(unlinkedReply.text, /tg:\/\/user\?id=88/);
assert.match(unlinkedReply.text, /الحزمة المثبتة: غير معروفة/);

sent.length = 0;
response = await worker.fetch(webhook("/notify"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.equal(
  sent[0].reply_markup.inline_keyboard[0][0].callback_data,
  "notify:all",
);
assert.equal(
  sent[0].reply_markup.inline_keyboard[1][0].callback_data,
  "notify:versions",
);
assert.ok(
  webhookCalls.some((call) =>
    (call.allowed_updates || []).includes("callback_query"),
  ),
);

sent.length = 0;
response = await worker.fetch(callbackRequest("notify:versions"), env);
assert.equal(response.status, 200);
assert.ok(
  sent.some((entry) =>
    (entry.reply_markup?.inline_keyboard || [])
      .flat()
      .some((button) => button.callback_data === "notify:ver:1.3.6"),
  ),
);

sent.length = 0;
response = await worker.fetch(webhook("/notify version 1.3.6"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.match(sent[0].text, /أرسل نص الإشعار/);
sent.length = 0;
response = await worker.fetch(webhook("رسالة إصدار بانتظار"), env);
assert.equal(response.status, 200);
assert.ok(
  sent.some(
    (entry) => entry.chatId === "77" && /رسالة إصدار بانتظار/.test(entry.text),
  ),
);

sent.length = 0;
response = await worker.fetch(webhook("/notify version 1.3.6 إصدار محدد"), env);
assert.equal(response.status, 200);
assert.ok(
  sent.some((entry) => entry.chatId === "77" && /إصدار محدد/.test(entry.text)),
);

sent.length = 0;
response = await worker.fetch(webhook("/notify all رسالة عامة"), env);
assert.equal(response.status, 200);
assert.ok(
  sent.some((entry) => entry.chatId === "77" && /رسالة عامة/.test(entry.text)),
);

response = await worker.fetch(
  new Request("https://worker.test/api/notifications?version=1.3.6&since=0"),
  env,
);
assert.equal(response.status, 200);
assert.equal(response.headers.get("access-control-allow-origin"), "*");
const announcements = (await response.json()).announcements;
assert.ok(announcements.some((item) => /رسالة عامة/.test(item.text)));
assert.ok(announcements.some((item) => /إصدار محدد/.test(item.text)));

response = await worker.fetch(
  new Request("https://worker.test/api/notifications?version=9.9.9&since=0"),
  env,
);
assert.equal(response.status, 200);
const otherVersionAnnouncements = (await response.json()).announcements;
assert.ok(
  !otherVersionAnnouncements.some((item) => /إصدار محدد/.test(item.text)),
);

sent.length = 0;
response = await worker.fetch(callbackRequest("notify:ver:1.3.6"), env);
assert.equal(response.status, 200);
assert.ok(sent.some((entry) => /1\.3\.6/.test(entry.text)));
sent.length = 0;
response = await worker.fetch(webhook("رسالة تفاعلية"), env);
assert.equal(response.status, 200);
assert.ok(
  sent.some(
    (entry) => entry.chatId === "77" && /رسالة تفاعلية/.test(entry.text),
  ),
);

sent.length = 0;
response = await worker.fetch(callbackRequest("notify:all"), env);
assert.equal(response.status, 200);
assert.ok(sent.some((entry) => /جميع المستخدمين/.test(entry.text)));
sent.length = 0;
response = await worker.fetch(webhook("رسالة جماعية للجميع"), env);
assert.equal(response.status, 200);
assert.ok(
  sent.some(
    (entry) => entry.chatId === "77" && /رسالة جماعية للجميع/.test(entry.text),
  ),
);

sent.length = 0;
response = await worker.fetch(
  callbackRequest("notify:all", 77, { withMessage: false }),
  env,
);
assert.equal(response.status, 200);
assert.match(sent[0]?.text || "", /أرسل نص الإشعار/);

sent.length = 0;
response = await worker.fetch(callbackRequest("notify:all", 88), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 0);

sent.length = 0;
response = await worker.fetch(
  callbackRequest("notify:all", 77, { chatType: "group" }),
  env,
);
assert.equal(response.status, 200);
assert.equal(sent.length, 0);

sent.length = 0;
response = await worker.fetch(webhook("/notify اختبار", 88), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /الأمر غير متاح/);

sent.length = 0;
response = await worker.fetch(webhook("/privacy"), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /telegra\.ph/);

sent.length = 0;
response = await worker.fetch(webhook("/unlink"), env);
assert.equal(response.status, 200);
assert.equal(
  sent[0].reply_markup.inline_keyboard[0][0].callback_data,
  "unlink:confirm",
);

await env.KV.put("link:ABCD2345", JSON.stringify({ createdAt: Date.now() }));
sent.length = 0;
response = await worker.fetch(webhook("/start ABCD2345"), env);
assert.equal(response.status, 200);
const confirmation = sent.find((message) => /طلب ربط/.test(message.text));
assert.ok(confirmation);
assert.equal(
  confirmation.reply_markup.inline_keyboard[0][0].callback_data,
  "link:approve:ABCD2345",
);
assert.equal(
  confirmation.reply_markup.inline_keyboard[0][1].callback_data,
  "link:reject:ABCD2345",
);
assert.ok(JSON.parse(env.KV.map.get("link:ABCD2345")).pending);

response = await worker.fetch(
  new Request("https://worker.test/api/link/status?code=abcd2345"),
  env,
);
const pending = await response.json();
assert.equal(pending.linked, false);
assert.equal(pending.pending, true);

response = await worker.fetch(callbackRequest("link:approve:ABCD2345"), env);
assert.equal(response.status, 200);
assert.equal(JSON.parse(env.KV.map.get("link:ABCD2345")).chatId, "77");
assert.ok(edits.some((message) => /تم تأكيد ربط/.test(message.text)));

response = await worker.fetch(
  new Request("https://worker.test/api/link/status?code=abcd2345"),
  env,
);
const linked = await response.json();
assert.equal(linked.linked, true);
assert.ok(linked.deviceToken);
assert.equal(linked.chat.name, "Test");
assert.equal(linked.chat.userId, "77");
assert.equal(linked.chat.username, "");
assert.match(linked.chat.avatar, /^data:image\/jpeg;base64,/);
assert.equal(env.KV.map.get(`chat:77:${linked.deviceToken}`), "1");
assert.ok(
  [...env.KV.map.keys()].some((key) => {
    if (!key.startsWith("analytics:event:")) return false;
    const event = JSON.parse(env.KV.map.get(key));
    return event.type === "telegram.link" && event.chatId === "77";
  }),
);

sent.length = 0;
response = await worker.fetch(webhook("/beta"), env);
assert.equal(response.status, 200);
assert.ok(sent.some((message) => /لوحة الإحصائيات — بيتا/.test(message.text)));

await env.KV.put("link:REJECT01", JSON.stringify({ createdAt: Date.now() }));
await worker.fetch(webhook("/start REJECT01"), env);
edits.length = 0;
response = await worker.fetch(callbackRequest("link:reject:REJECT01"), env);
assert.equal(response.status, 200);
assert.equal(JSON.parse(env.KV.map.get("link:REJECT01")).rejected, true);
assert.ok(edits.some((message) => /تم رفض/.test(message.text)));

const secret = "client-secret-1234567890";
response = await worker.fetch(
  new Request("https://worker.test/api/link/start", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clientSecret: secret }),
  }),
  env,
);
assert.equal(response.status, 200);
const secretLink = await response.json();
assert.ok(secretLink.code);
assert.ok(
  JSON.parse(env.KV.map.get(`link:${secretLink.code}`)).clientSecretHash,
);

await worker.fetch(webhook(`/start ${secretLink.code}`), env);
response = await worker.fetch(
  callbackRequest(`link:approve:${secretLink.code}`),
  env,
);
assert.equal(response.status, 200);

response = await worker.fetch(
  new Request(`https://worker.test/api/link/status?code=${secretLink.code}`),
  env,
);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "invalid_secret");

response = await worker.fetch(
  new Request(
    `https://worker.test/api/link/status?code=${secretLink.code}&secret=${secret}`,
  ),
  env,
);
assert.equal(response.status, 200);
const secretLinked = await response.json();
assert.equal(secretLinked.linked, true);
assert.ok(secretLinked.deviceToken);

response = await worker.fetch(
  new Request("https://worker.test/api/link/cancel", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ code: secretLink.code, clientSecret: secret }),
  }),
  env,
);
assert.equal(response.status, 200);
const revoked = await response.json();
assert.equal(revoked.cancelled, true);
assert.equal(revoked.revoked, true);
assert.equal(env.KV.map.has(`link:${secretLink.code}`), false);
assert.equal(env.KV.map.has(`device:${secretLinked.deviceToken}`), false);

response = await worker.fetch(
  new Request("https://worker.test/api/link/status?code=REJECT01"),
  env,
);
assert.equal((await response.json()).rejected, true);

sent.length = 0;
response = await worker.fetch(callbackRequest("unlink:confirm"), env);
assert.equal(response.status, 200);
assert.equal(env.KV.map.has(`chat:77:${linked.deviceToken}`), false);
assert.equal(env.KV.map.has(`device:${linked.deviceToken}`), false);
assert.ok(sent.some((message) => /تم فك ربط هذه المحادثة/.test(message.text)));
assert.ok(
  [...env.KV.map.keys()].some((key) => {
    if (!key.startsWith("analytics:event:")) return false;
    const event = JSON.parse(env.KV.map.get(key));
    return event.type === "telegram.unlink" && event.chatId === "77";
  }),
);

const apiTokenA = "api-token-a";
const apiTokenB = "api-token-b";
for (const token of [apiTokenA, apiTokenB]) {
  await env.KV.put(
    `device:${token}`,
    JSON.stringify({
      chatId: "77",
      userId: "77",
      expiresAt: Date.now() + 60000,
    }),
  );
  await env.KV.put(`chat:77:${token}`, "1");
}
const deviceIdOf = (token) =>
  createHash("sha256").update(token).digest("hex").slice(0, 12);

response = await worker.fetch(
  new Request("https://worker.test/api/devices", {
    headers: { authorization: `Bearer ${apiTokenA}` },
  }),
  env,
);
assert.equal(response.status, 200);
const deviceList = await response.json();
const listedIds = deviceList.devices.map((item) => item.id);
assert.ok(listedIds.includes(deviceIdOf(apiTokenA)));
assert.ok(listedIds.includes(deviceIdOf(apiTokenB)));
assert.equal(
  deviceList.devices.find((item) => item.id === deviceIdOf(apiTokenA)).current,
  true,
);
assert.equal(
  deviceList.devices.find((item) => item.id === deviceIdOf(apiTokenB)).current,
  false,
);

response = await worker.fetch(
  new Request("https://worker.test/api/devices/revoke", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiTokenA}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ id: deviceIdOf(apiTokenA) }),
  }),
  env,
);
assert.equal(response.status, 400);
assert.equal((await response.json()).code, "cannot_revoke_current");

response = await worker.fetch(
  new Request("https://worker.test/api/devices/revoke", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiTokenA}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ id: deviceIdOf(apiTokenB) }),
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal((await response.json()).revoked, true);
assert.equal(env.KV.map.has(`device:${apiTokenB}`), false);
assert.equal(env.KV.map.has(`chat:77:${apiTokenB}`), false);

response = await worker.fetch(
  new Request("https://worker.test/api/devices/revoke", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiTokenA}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ id: "deadbeefcafe" }),
  }),
  env,
);
assert.equal(response.status, 404);
assert.equal((await response.json()).code, "device_not_found");

await env.KV.put(
  `device:${apiTokenB}`,
  JSON.stringify({ chatId: "77", userId: "77", expiresAt: Date.now() + 60000 }),
);
await env.KV.put(`chat:77:${apiTokenB}`, "1");

response = await worker.fetch(
  new Request("https://worker.test/api/unlink", {
    method: "POST",
    headers: { authorization: `Bearer ${apiTokenA}` },
  }),
  env,
);
assert.equal(response.status, 200);
const unlinked = await response.json();
assert.equal(unlinked.unlinked, true);
assert.equal(unlinked.revoked, 2);
for (const token of [apiTokenA, apiTokenB]) {
  assert.equal(env.KV.map.has(`device:${token}`), false);
  assert.equal(env.KV.map.has(`chat:77:${token}`), false);
}

await env.KV.put("blocked:77", "1");
sent.length = 0;
response = await worker.fetch(webhook("/notify all إشعار لمستخدم محظور"), env);
assert.equal(response.status, 200);
assert.equal(
  sent.some((entry) => /إشعار من مطوّر/.test(entry.text)),
  false,
);
await env.KV.delete("blocked:77");

console.log(
  "ok - Telegram bot stats are restricted to the linked private chat",
);
