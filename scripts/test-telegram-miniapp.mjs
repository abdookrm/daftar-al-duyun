import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import worker from "../cloudflare/telegram-worker/src/index.js";
import { buildMiniAppDataset } from "../cloudflare/telegram-worker/src/miniapp-data.js";
import { APP_VERSION } from "../cloudflare/telegram-worker/src/version.js";

const appVersion = JSON.parse(
  readFileSync(new URL("../app.json", import.meta.url), "utf8"),
).expo.version;
assert.equal(APP_VERSION, appVersion);

const BOT_TOKEN = "123456:test-bot-token";

class MemoryKV {
  constructor(entries = []) {
    this.map = new Map(entries);
    this.puts = [];
  }
  async get(key) {
    return this.map.get(key) ?? null;
  }
  async put(key, value, options) {
    this.map.set(key, String(value));
    this.puts.push({ key, options });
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

async function signInitData(userId, { authDate = Math.floor(Date.now() / 1000), chat } = {}) {
  const params = new URLSearchParams();
  params.set("auth_date", String(authDate));
  params.set("query_id", "AAH-test-query");
  if (chat) params.set("chat", JSON.stringify(chat));
  params.set(
    "user",
    JSON.stringify({
      id: userId,
      first_name: "Test",
      last_name: "User",
      username: "tester",
      language_code: "ar",
    }),
  );
  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData")
    .update(BOT_TOKEN)
    .digest();
  const hash = createHmac("sha256", secret)
    .update(dataCheckString)
    .digest("hex");
  params.set("hash", hash);
  return params.toString();
}

const backup77 = {
  schemaVersion: 1,
  settings: { currency: "SDG" },
  contacts: [
    { id: 1, n: "أحمد", ph: "+249912345678" },
    { id: 2, n: "سارة", ph: "+249923456789" },
  ],
  debts: [
    {
      id: 10,
      c: 1,
      debtor: 1,
      desc: "قرض",
      ao: 1000,
      di: "2026-01-01",
      due: "2026-01-15",
      settled: false,
    },
    {
      id: 11,
      c: 2,
      debtor: 0,
      desc: "فاتورة",
      ao: 500,
      di: "2026-02-01",
      due: "2026-12-20",
      settled: false,
    },
    {
      id: 12,
      c: 1,
      debtor: 1,
      desc: "دين مسدد",
      ao: 200,
      di: "2026-03-01",
      due: "",
      settled: true,
    },
  ],
  pays: [
    { id: 20, d: 10, a: -300, dt: "2026-02-01", n: "دفعة" },
    { id: 21, d: 11, a: -100, dt: "2026-02-05", n: "دفعة" },
    { id: 22, d: 12, a: -200, dt: "2026-03-05", n: "سداد" },
  ],
};

const backup88 = {
  schemaVersion: 1,
  settings: { currency: "USD" },
  contacts: [{ id: 2, n: "Other User Contact" }],
  debts: [
    {
      id: 99,
      c: 2,
      debtor: 1,
      desc: "Other debt",
      ao: 50,
      di: "2026-05-01",
      due: "2026-06-01",
      settled: false,
    },
  ],
  pays: [],
};

const dataset = buildMiniAppDataset(backup77, {
  source: { messageId: "1", fileName: "daftar-al-duyun-db-2026-12-07.json", date: "1765200000" },
  generatedAt: "2026-12-07T12:00:00.000Z",
});
assert.equal(dataset.summary.owedToMe, 700);
assert.equal(dataset.summary.owedByMe, 400);
assert.equal(dataset.summary.net, 300);
assert.equal(dataset.summary.totalPrincipal, 1700);
assert.equal(dataset.summary.totalPaid, 600);
assert.equal(dataset.summary.collectionRate, 35.29);
assert.equal(dataset.counts.debts, 3);
assert.equal(dataset.counts.open, 2);
assert.equal(dataset.counts.settled, 1);
assert.equal(dataset.counts.overdue, 1);
assert.equal(dataset.aging.total.d90_plus.amount, 700);
assert.equal(dataset.contacts.find((contact) => contact.id === "1").toMe, 700);
assert.equal(dataset.contacts.find((contact) => contact.id === "2").byMe, 400);
assert.equal(dataset.contacts.find((contact) => contact.id === "1").phone, "+••••••••5678");
assert.equal(dataset.debts.find((debt) => debt.id === "10").status, "overdue");
assert.equal(dataset.debts.find((debt) => debt.id === "12").status, "settled");

const files = new Map([
  ["file-77", { path: "backup-77.json", state: backup77 }],
  ["file-88", { path: "backup-88.json", state: backup88 }],
]);
const sent = [];
let getFileCalls = 0;
globalThis.fetch = async (url, options = {}) => {
  const target = String(url);
  if (target.includes("/getFile")) {
    getFileCalls += 1;
    const body = JSON.parse(options.body || "{}");
    const file = files.get(body.file_id);
    if (!file) throw new Error(`unknown file ${body.file_id}`);
    return new Response(
      JSON.stringify({ ok: true, result: { file_path: file.path, file_size: 1024 } }),
      { headers: { "content-type": "application/json" } },
    );
  }
  if (target.endsWith("/backup-77.json"))
    return new Response(JSON.stringify(backup77));
  if (target.endsWith("/backup-88.json"))
    return new Response(JSON.stringify(backup88));
  if (target.includes("/getUserProfilePhotos"))
    return new Response(
      JSON.stringify({ ok: true, result: { photos: [] } }),
      { headers: { "content-type": "application/json" } },
    );
  if (target.includes("/sendMessage")) {
    const body = JSON.parse(options.body || "{}");
    sent.push(body);
    return new Response(JSON.stringify({ ok: true, result: {} }));
  }
  if (target.includes("/setWebhook"))
    return new Response(JSON.stringify({ ok: true, result: true }));
  if (target.includes("/setMyCommands"))
    return new Response(JSON.stringify({ ok: true, result: true }));
  if (target.includes("/setChatMenuButton"))
    return new Response(JSON.stringify({ ok: true, result: true }));
  if (target.includes("/deleteMessage"))
    return new Response(
      JSON.stringify({
        ok: false,
        description: "Bad Request: message to delete not found",
      }),
      { status: 400, headers: { "content-type": "application/json" } },
    );
  throw new Error(`unexpected ${target}`);
};

const env = {
  BOT_TOKEN,
  TELEGRAM_WEBHOOK_SECRET: "hook-secret",
  SETUP_KEY: "setup-key",
  BOT_USERNAME: "abdooledgerbot",
  APP_ORIGIN: "*",
  KV: new MemoryKV([
    ["chat:77:token-77", "1"],
    ["device:token-77", JSON.stringify({ chatId: "77", userId: "77", title: "Test User" })],
    ["chat:88:token-88", "1"],
    ["device:token-88", JSON.stringify({ chatId: "88", userId: "88", title: "Other User" })],
    [
      "msg:77:1",
      JSON.stringify({
        messageId: "1",
        chatId: "77",
        kind: "database",
        fileId: "file-77",
        fileName: "daftar-al-duyun-db-2026-12-07.json",
        date: "1765200000",
      }),
    ],
    [
      "msg:77:2",
      JSON.stringify({
        messageId: "2",
        chatId: "77",
        kind: "stats",
        fileId: "stats-77",
        fileName: "daftar-al-duyun-stats-2026-12-07.json",
        date: "1765200001",
      }),
    ],
    [
      "msg:88:1",
      JSON.stringify({
        messageId: "1",
        chatId: "88",
        kind: "database",
        fileId: "file-88",
        fileName: "daftar-al-duyun-db-2026-12-07.json",
        date: "1765200002",
      }),
    ],
  ]),
};

const summaryRequest = (initData) =>
  new Request("https://worker.test/api/miniapp/summary", {
    headers: initData ? { "x-telegram-init-data": initData } : {},
  });

let response = await worker.fetch(
  new Request("https://worker.test/app"),
  env,
);
assert.equal(response.status, 200);
assert.match(response.headers.get("content-type"), /text\/html/);
const page = await response.text();
assert.match(page, /لوحة دفتر الديون/);
assert.match(page, /\/api\/miniapp\/summary/);
assert.match(page, new RegExp(`v${appVersion.replaceAll(".", "\\.")}`));

response = await worker.fetch(summaryRequest(""), env);
assert.equal(response.status, 401);
assert.equal((await response.json()).code, "missing_init_data");

const init77 = await signInitData(77);
const badInit = init77.replace(/hash=[0-9a-f]+/, "hash=" + "0".repeat(64));
response = await worker.fetch(summaryRequest(badInit), env);
assert.equal(response.status, 401);
assert.equal((await response.json()).code, "unauthorized");

const expired = await signInitData(77, {
  authDate: Math.floor(Date.now() / 1000) - 90000,
});
response = await worker.fetch(summaryRequest(expired), env);
assert.equal(response.status, 401);
assert.equal((await response.json()).code, "expired");

response = await worker.fetch(summaryRequest(init77), env);
assert.equal(response.status, 200);
const payload = await response.json();
assert.equal(payload.ok, true);
assert.equal(payload.viewer.userId, "77");
assert.equal(payload.data.summary.owedToMe, 700);
assert.equal(payload.data.contacts.length, 2);
assert.equal(payload.data.source.messageId, "1");
assert.ok(env.KV.map.has("miniapp:77:1"));

const callsAfterFirst = getFileCalls;
response = await worker.fetch(summaryRequest(init77), env);
assert.equal(response.status, 200);
assert.equal(getFileCalls, callsAfterFirst, "cached summary must not re-download the backup");

const groupInit = await signInitData(77, { chat: { id: -1001, type: "group" } });
response = await worker.fetch(summaryRequest(groupInit), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "private_only");

const mismatchInit = await signInitData(77, { chat: { id: 88, type: "private" } });
response = await worker.fetch(summaryRequest(mismatchInit), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "chat_mismatch");

const init88 = await signInitData(88);
response = await worker.fetch(summaryRequest(init88), env);
assert.equal(response.status, 200);
const other = await response.json();
assert.equal(other.data.summary.owedToMe, 50);
assert.equal(other.data.contacts[0].name, "Other User Contact");
assert.ok(!JSON.stringify(other).includes("أحمد"));
assert.ok(!JSON.stringify(other).includes('"id":"10"'));

const init99 = await signInitData(99);
response = await worker.fetch(summaryRequest(init99), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "not_linked");

const linkRequest = (code, initData, confirmed = true) =>
  new Request("https://worker.test/api/link/miniapp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-init-data": initData,
    },
    body: JSON.stringify({ code, confirmed }),
  });

await env.KV.put("link:MINI1234", JSON.stringify({ createdAt: Date.now() }));
response = await worker.fetch(linkRequest("mini1234", init99, false), env);
assert.equal(response.status, 400);
assert.equal((await response.json()).code, "confirmation_required");
response = await worker.fetch(linkRequest("mini1234", init99), env);
assert.equal(response.status, 200);
const miniLinked = await response.json();
assert.equal(miniLinked.linked, true);
assert.equal(JSON.parse(env.KV.map.get("link:MINI1234")).chatId, "99");

response = await worker.fetch(linkRequest("MINI1234", init88), env);
assert.equal(response.status, 409);
assert.equal((await response.json()).code, "code_used");

response = await worker.fetch(linkRequest("NOPE9999", init99), env);
assert.equal(response.status, 404);
assert.equal((await response.json()).code, "invalid_code");

const rejectRequest = (code, initData) =>
  new Request("https://worker.test/api/link/reject", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-init-data": initData,
    },
    body: JSON.stringify({ code }),
  });
await env.KV.put(
  "link:REJECT01",
  JSON.stringify({
    createdAt: Date.now(),
    pending: { chatId: "99", title: "Test" },
  }),
);
response = await worker.fetch(rejectRequest("REJECT01", init88), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "not_pending");
response = await worker.fetch(rejectRequest("REJECT01", init99), env);
assert.equal(response.status, 200);
assert.equal((await response.json()).rejected, true);
response = await worker.fetch(
  new Request("https://worker.test/api/link/status?code=REJECT01"),
  env,
);
assert.equal((await response.json()).rejected, true);

response = await worker.fetch(
  new Request("https://worker.test/api/link/status?code=MINI1234"),
  env,
);
assert.equal(response.status, 200);
const miniStatus = await response.json();
assert.equal(miniStatus.linked, true);
assert.ok(miniStatus.deviceToken);
assert.equal(miniStatus.chat.chatId, "99");
const firstMiniToken = miniStatus.deviceToken;
response = await worker.fetch(
  new Request("https://worker.test/api/link/status?code=MINI1234"),
  env,
);
assert.equal((await response.json()).deviceToken, firstMiniToken);

response = await worker.fetch(
  new Request("https://worker.test/api/status", {
    headers: { Authorization: "Bearer token-77" },
  }),
  env,
);
assert.equal(response.status, 200);
const statusPayload = await response.json();
assert.equal(statusPayload.database.messageId, "1");
assert.equal(statusPayload.stats.messageId, "2");

await env.KV.put(
  "device:expired-token",
  JSON.stringify({ chatId: "77", expiresAt: Date.now() - 1000 }),
);
response = await worker.fetch(
  new Request("https://worker.test/api/me", {
    headers: { Authorization: "Bearer expired-token" },
  }),
  env,
);
assert.equal(response.status, 401);
assert.equal(env.KV.map.has("device:expired-token"), false);

await env.KV.put(
  "device:expired-mini",
  JSON.stringify({ chatId: "100", userId: "100", expiresAt: Date.now() - 1000 }),
);
await env.KV.put("chat:100:expired-mini", "1");
response = await worker.fetch(summaryRequest(await signInitData(100)), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "not_linked");
assert.equal(env.KV.map.has("device:expired-mini"), false);
assert.equal(env.KV.map.has("chat:100:expired-mini"), false);

const webhook = (text, chatId = 77) =>
  new Request("https://worker.test/telegram/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-telegram-bot-api-secret-token": "hook-secret",
    },
    body: JSON.stringify({
      message: {
        message_id: 1,
        date: 1765200000,
        chat: { id: chatId, type: "private" },
        from: { id: chatId, first_name: "Test" },
        text,
      },
    }),
  });

sent.length = 0;
response = await worker.fetch(webhook("/app"), env);
assert.equal(response.status, 200);
assert.equal(sent.length, 1);
assert.equal(
  sent[0].reply_markup.inline_keyboard[0][0].web_app.url,
  "https://worker.test/app",
);

sent.length = 0;
response = await worker.fetch(webhook("/app", 100), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /غير مرتبطة/);

sent.length = 0;
response = await worker.fetch(webhook("/help"), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /\/app/);

response = await worker.fetch(
  new Request("https://worker.test/api/setup?key=setup-key"),
  env,
);
assert.equal(response.status, 200);

response = await worker.fetch(
  new Request("https://worker.test/api/install", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      installId: "testinstall1234",
      environment: "android",
      platform: "android",
      arch: "arm64",
      version: appVersion,
      locale: "ar",
    }),
  }),
  env,
);
assert.equal(response.status, 200);
const installPut = env.KV.puts
  .filter((entry) => entry.key === "install:android:testinstall1234")
  .at(-1);
assert.ok(installPut);
assert.ok(installPut.options.expirationTtl <= 365 * 24 * 60 * 60);

const oversized = new File(
  [new Uint8Array(8 * 1024 * 1024 + 1)],
  "daftar-al-duyun-db-2026-12-07.json",
  { type: "application/json" },
);
const oversizedForm = new FormData();
oversizedForm.append("file", oversized);
oversizedForm.append("kind", "database");
oversizedForm.append("fileName", oversized.name);
response = await worker.fetch(
  new Request("https://worker.test/api/backup", {
    method: "POST",
    headers: { Authorization: "Bearer token-77" },
    body: oversizedForm,
  }),
  env,
);
assert.equal(response.status, 413);
assert.equal((await response.json()).code, "backup_too_large");

await env.KV.put(
  "msg:77:404",
  JSON.stringify({
    messageId: "404",
    chatId: "77",
    kind: "database",
    fileId: "gone",
    fileName: "daftar-al-duyun-db-2026-12-07.json",
    date: "1765200003",
  }),
);
response = await worker.fetch(
  new Request("https://worker.test/api/backup/404", {
    method: "DELETE",
    headers: { Authorization: "Bearer token-77" },
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal((await response.json()).deleted, true);
assert.equal(env.KV.map.has("msg:77:404"), false);

console.log(
  "ok - Mini App validates Telegram initData, isolates chats, caches data, and serves /app",
);
