import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import worker from "../cloudflare/telegram-worker/src/index.js";
import { buildMiniAppSummary } from "../src/miniapp-summary.js";
import { APP_VERSION } from "../cloudflare/telegram-worker/src/version.js";

const appVersion = JSON.parse(
  readFileSync(new URL("../app.json", import.meta.url), "utf8"),
).expo.version;
assert.equal(APP_VERSION, appVersion);

const BOT_TOKEN = "123456:test-bot-token";

class MemoryDBStatement {
  constructor(db, sql) {
    this.db = db;
    this.sql = sql;
    this.params = [];
  }
  bind(...params) {
    this.params = params;
    return this;
  }
  async run() {
    if (/INSERT INTO cloud_snapshots/.test(this.sql)) {
      const p = this.params;
      const row = {
        id: this.db.rows.length + 1,
        chat_id: p[0],
        message_id: p[1],
        kind: p[2],
        file_id: p[3],
        file_name: p[4],
        file_size: p[5],
        sha256: p[6],
        schema_version: p[7],
        app_version: p[8],
        device_id: p[9],
        channel: p[10],
        telegram_chat_id: p[11],
        created_at: p[12],
        updated_at: p[13],
      };
      const existing = this.db.rows.find(
        (item) =>
          item.chat_id === row.chat_id && item.message_id === row.message_id,
      );
      if (existing) Object.assign(existing, row);
      else this.db.rows.push(row);
    }
    if (/DELETE FROM cloud_snapshots/.test(this.sql)) {
      const [chatId, messageId, channel] = this.params;
      this.db.rows = this.db.rows.filter(
        (row) =>
          !(
            row.chat_id === chatId &&
            row.message_id === messageId &&
            row.channel === channel
          ),
      );
    }
    return { success: true };
  }
  async first() {
    const [chatId, messageId] = this.params;
    return (
      this.db.rows.find(
        (row) => row.chat_id === chatId && row.message_id === messageId,
      ) || null
    );
  }
  async all() {
    const [chatId, channel, limit] = this.params;
    return {
      results: this.db.rows
        .filter((row) => row.chat_id === chatId && row.channel === channel)
        .sort((left, right) => right.created_at - left.created_at)
        .slice(0, limit),
    };
  }
}

class MemoryDB {
  constructor() {
    this.rows = [];
  }
  prepare(sql) {
    return new MemoryDBStatement(this, sql);
  }
}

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
    this.puts.push({ key, value: String(value), options });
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

async function signInitData(
  userId,
  { authDate = Math.floor(Date.now() / 1000), chat } = {},
) {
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
  const secret = createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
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

const aggregate = buildMiniAppSummary(backup77, {
  appVersion: "1.4.6-beta.2",
  generatedAt: "2026-12-07T12:00:00.000Z",
});
assert.equal(aggregate.format, "daftar-al-duyun-miniapp-summary");
assert.equal(aggregate.counts.contacts, 2);
assert.equal(aggregate.counts.debts, 3);
assert.equal(aggregate.counts.openDebts, 2);
assert.equal(aggregate.counts.overdueDebts, 1);
assert.equal(aggregate.totals.owedToMe, 700);
assert.equal(aggregate.totals.owedByMe, 400);
assert.equal(aggregate.totals.net, 300);
assert.equal(aggregate.currency, "SDG");
assert.ok(!JSON.stringify(aggregate).includes("أحمد"));
assert.ok(!JSON.stringify(aggregate).includes("قرض"));
assert.ok(!JSON.stringify(aggregate).includes("دفعة"));

const files = new Map([
  ["file-77", { path: "backup-77.json", state: backup77 }],
  ["file-88", { path: "backup-88.json", state: backup88 }],
  ["file-beta-9", { path: "backup-77.json", state: backup77 }],
]);
const sent = [];
const documents = [];
let getFileCalls = 0;
globalThis.fetch = async (url, options = {}) => {
  const target = String(url);
  if (target.includes("/getFile")) {
    getFileCalls += 1;
    const body = JSON.parse(options.body || "{}");
    const file = files.get(body.file_id);
    if (!file) throw new Error(`unknown file ${body.file_id}`);
    return new Response(
      JSON.stringify({
        ok: true,
        result: { file_path: file.path, file_size: 1024 },
      }),
      { headers: { "content-type": "application/json" } },
    );
  }
  if (target.endsWith("/backup-77.json"))
    return new Response(JSON.stringify(backup77));
  if (target.endsWith("/backup-88.json"))
    return new Response(JSON.stringify(backup88));
  if (target.includes("/getUserProfilePhotos"))
    return new Response(JSON.stringify({ ok: true, result: { photos: [] } }), {
      headers: { "content-type": "application/json" },
    });
  if (target.includes("/sendDocument")) {
    const body = options.body;
    const fileName =
      (body && typeof body.get === "function" && body.get("document")?.name) ||
      "daftar-al-duyun-db-beta.json";
    documents.push({
      chatId: String(body?.get?.("chat_id") || ""),
      caption: String(body?.get?.("caption") || ""),
      fileName,
    });
    return new Response(
      JSON.stringify({
        ok: true,
        result: {
          message_id: 9,
          date: 1765200009,
          document: { file_id: "file-beta-9", file_name: fileName },
        },
      }),
      { headers: { "content-type": "application/json" } },
    );
  }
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
  DEV_TELEGRAM_USER_ID: "77",
  BETA_TELEGRAM_USER_IDS: "77",
  BOT_USERNAME: "abdooledgerbot",
  APP_ORIGIN: "*",
  ARCHIVE_CHAT_ID: "",
  DEV_STATS_CHAT_ID: "",
  DB: new MemoryDB(),
  KV: new MemoryKV([
    ["chat:77:token-77", "1"],
    [
      "device:token-77",
      JSON.stringify({ chatId: "77", userId: "77", title: "Test User" }),
    ],
    ["chat:88:token-88", "1"],
    [
      "device:token-88",
      JSON.stringify({ chatId: "88", userId: "88", title: "Other User" }),
    ],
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
      "beta:msg:77:3",
      JSON.stringify({
        messageId: "3",
        chatId: "77",
        kind: "database",
        fileId: "file-77",
        fileName: "daftar-al-duyun-db-beta-2026-12-07.json",
        date: "1765200003",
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

let response = await worker.fetch(new Request("https://worker.test/app"), env);
assert.equal(response.status, 200);
assert.match(response.headers.get("content-type"), /text\/html/);
const page = await response.text();
const pageCsp = response.headers.get("content-security-policy") || "";
const pageNonce = pageCsp.match(/'nonce-([a-f0-9]+)'/)?.[1];
assert.ok(pageNonce, "Mini App CSP must carry a script nonce");
assert.match(pageCsp, /script-src 'self' 'nonce-/);
assert.doesNotMatch(pageCsp, /script-src[^;]*'unsafe-inline'/);
assert.match(page, new RegExp(`<script nonce="${pageNonce}">`));
assert.match(page, /لوحة دفتر الديون/);
assert.match(page, /\/api\/miniapp\/summary/);
assert.match(page, /announcementBanner/);
assert.match(page, /announcementFromDeveloper/);
assert.match(page, new RegExp(`v${appVersion.replaceAll(".", "\\.")}`));

response = await worker.fetch(new Request("https://worker.test/app-beta"), env);
assert.equal(response.status, 200);
const betaPage = await response.text();
const betaCsp = response.headers.get("content-security-policy") || "";
const betaNonce = betaCsp.match(/'nonce-([a-f0-9]+)'/)?.[1];
assert.ok(betaNonce, "Beta Mini App CSP must carry a script nonce");
assert.match(betaPage, new RegExp(`<script nonce="${betaNonce}">`));
assert.match(betaPage, /\/api\/beta\/miniapp\/summary/);
assert.match(betaPage, /نسخة بيتا/);
assert.match(betaPage, /Beta/);

response = await worker.fetch(summaryRequest(""), env);
assert.equal(response.status, 401);
assert.equal((await response.json()).code, "missing_init_data");

const init77 = await signInitData(77);
const announcementCreatedAt = Date.now();
await env.KV.put(
  `announcement:${announcementCreatedAt}-miniapp-test`,
  JSON.stringify({
    id: "miniapp-test",
    text: "إشعار تجريبي داخل التطبيق المصغر",
    mode: "all",
    version: "",
    createdAt: announcementCreatedAt,
  }),
);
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
assert.equal(payload.data, null);
assert.equal(payload.summary, null);
assert.equal(payload.needsSummary, true);
assert.equal(payload.announcements.length, 1);
assert.equal(payload.announcements[0].text, "إشعار تجريبي داخل التطبيق المصغر");
assert.ok(!env.KV.map.has("miniapp:77:1"));

const betaSummaryRequest = (initData) =>
  new Request("https://worker.test/api/beta/miniapp/summary", {
    headers: initData ? { "x-telegram-init-data": initData } : {},
  });
response = await worker.fetch(betaSummaryRequest(init77), env);
assert.equal(response.status, 200);
const betaPayload = await response.json();
assert.equal(betaPayload.viewer.beta, true);
assert.equal(betaPayload.data, null);
assert.equal(betaPayload.needsSummary, true);
assert.ok(!env.KV.map.has("beta:miniapp-beta:77:3"));

const betaForm = new FormData();
betaForm.append(
  "file",
  new File([JSON.stringify(backup77)], "daftar-al-duyun-db-beta.json", {
    type: "application/json",
  }),
);
betaForm.append("kind", "database");
betaForm.append("fileName", "daftar-al-duyun-db-beta.json");
response = await worker.fetch(
  new Request("https://worker.test/api/beta/backup", {
    method: "POST",
    headers: { Authorization: "Bearer token-77" },
    body: betaForm,
  }),
  env,
);
assert.equal(response.status, 200);
assert.ok(env.KV.map.has("beta:msg:77:9"));
assert.ok(!env.KV.map.has("msg:77:9"));

const v2Form = new FormData();
v2Form.append(
  "file",
  new File([JSON.stringify(backup77)], "daftar-al-duyun-full.json", {
    type: "application/json",
  }),
);
v2Form.append("fileName", "daftar-al-duyun-full.json");
v2Form.append("schemaVersion", "1");
v2Form.append("appVersion", appVersion);
v2Form.append("deviceId", "device-77");
response = await worker.fetch(
  new Request("https://worker.test/api/beta/cloud/v2/snapshot", {
    method: "POST",
    headers: { Authorization: "Bearer token-77" },
    body: v2Form,
  }),
  env,
);
assert.equal(response.status, 200);
const v2Upload = await response.json();
assert.equal(v2Upload.storage, "d1");
assert.equal(v2Upload.snapshot.sha256.length, 64);
assert.equal(v2Upload.snapshot.channel, "beta");
assert.equal(env.DB.rows.length, 1);

response = await worker.fetch(
  new Request("https://worker.test/api/beta/cloud/v2/snapshots", {
    headers: { Authorization: "Bearer token-77" },
  }),
  env,
);
assert.equal(response.status, 200);
const v2List = await response.json();
assert.equal(v2List.storage, "d1");
assert.equal(v2List.snapshots.length, 1);
assert.equal(v2List.snapshots[0].messageId, "9");

response = await worker.fetch(
  new Request("https://worker.test/api/beta/cloud/v2/snapshot/latest", {
    headers: { Authorization: "Bearer token-77" },
  }),
  env,
);
assert.equal(response.status, 200);
const v2Latest = await response.json();
assert.equal(v2Latest.snapshot.sha256, v2Upload.snapshot.sha256);

const badHashForm = new FormData();
badHashForm.append(
  "file",
  new File([JSON.stringify(backup77)], "daftar-al-duyun-full.json", {
    type: "application/json",
  }),
);
badHashForm.append("sha256", "0".repeat(64));
response = await worker.fetch(
  new Request("https://worker.test/api/beta/cloud/v2/snapshot", {
    method: "POST",
    headers: { Authorization: "Bearer token-77" },
    body: badHashForm,
  }),
  env,
);
assert.equal(response.status, 400);
assert.equal((await response.json()).code, "snapshot_checksum_mismatch");

env.KV.map.delete("beta:msg:77:9");
env.KV.map.delete("beta:msg:77:3");
env.KV.map.delete("beta:miniapp-beta:77:9");
response = await worker.fetch(betaSummaryRequest(init77), env);
assert.equal(response.status, 200);
const betaFromD1 = await response.json();
assert.equal(betaFromD1.data, null);
assert.equal(betaFromD1.needsSummary, true);

response = await worker.fetch(
  new Request("https://worker.test/api/beta/backup/9", {
    method: "DELETE",
    headers: { Authorization: "Bearer token-77" },
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal((await response.json()).deleted, true);
assert.equal(
  env.DB.rows.length,
  0,
  "deleting a backup must remove its D1 index",
);
assert.ok(!env.KV.map.has("beta:msg:77:9"));

const deleteForm = new FormData();
deleteForm.append(
  "file",
  new File([JSON.stringify(backup77)], "daftar-al-duyun-full.json", {
    type: "application/json",
  }),
);
deleteForm.append("fileName", "daftar-al-duyun-full.json");
response = await worker.fetch(
  new Request("https://worker.test/api/beta/cloud/v2/snapshot", {
    method: "POST",
    headers: { Authorization: "Bearer token-77" },
    body: deleteForm,
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal(env.DB.rows.length, 1);
response = await worker.fetch(
  new Request("https://worker.test/api/beta/backup/9", {
    method: "DELETE",
    headers: { Authorization: "Bearer token-77" },
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal(
  env.DB.rows.length,
  0,
  "D1 index must be deleted with the KV entry",
);

const init88Beta = await signInitData(88);
response = await worker.fetch(betaSummaryRequest(init88Beta), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "beta_not_allowed");

for (const path of [
  "/api/beta/status",
  "/api/beta/backups",
  "/api/beta/cloud/v2/snapshots",
]) {
  response = await worker.fetch(
    new Request(`https://worker.test${path}`, {
      headers: { Authorization: "Bearer token-88" },
    }),
    env,
  );
  assert.equal(response.status, 403, `${path} must reject non-beta users`);
  assert.equal((await response.json()).code, "beta_not_allowed");
}

const callsAfterFirst = getFileCalls;
response = await worker.fetch(summaryRequest(init77), env);
assert.equal(response.status, 200);
assert.equal(getFileCalls, callsAfterFirst);

const groupInit = await signInitData(77, {
  chat: { id: -1001, type: "group" },
});
response = await worker.fetch(summaryRequest(groupInit), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "private_only");

const mismatchInit = await signInitData(77, {
  chat: { id: 88, type: "private" },
});
response = await worker.fetch(summaryRequest(mismatchInit), env);
assert.equal(response.status, 403);
assert.equal((await response.json()).code, "chat_mismatch");

const init88 = await signInitData(88);
response = await worker.fetch(summaryRequest(init88), env);
assert.equal(response.status, 200);
const other = await response.json();
assert.equal(other.data, null);
assert.equal(other.needsSummary, true);
assert.ok(!JSON.stringify(other).includes("أحمد"));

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
  JSON.stringify({
    chatId: "100",
    userId: "100",
    expiresAt: Date.now() - 1000,
  }),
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
response = await worker.fetch(webhook("/beta"), env);
assert.equal(response.status, 200);
assert.equal(
  sent[0].reply_markup.inline_keyboard[0][0].web_app.url,
  "https://worker.test/app-beta",
);

sent.length = 0;
response = await worker.fetch(webhook("/beta", 88), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /غير متاحة/);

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
  .filter((entry) => entry.key === "install:testinstall1234")
  .at(-1);
assert.ok(installPut);
assert.ok(installPut.options.expirationTtl <= 365 * 24 * 60 * 60);
const activePut = env.KV.puts
  .filter((entry) => entry.key === "active:testinstall1234")
  .at(-1);
assert.ok(activePut);
assert.equal(JSON.parse(installPut.value).channel, "stable");

response = await worker.fetch(
  new Request("https://worker.test/api/install", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      installId: "testinstall1234",
      environment: "web",
      channel: "beta",
      distribution: "web",
      platform: "web",
      arch: "x64",
      packageType: "web",
      version: appVersion,
      versionCode: 0,
      buildId: "test-beta-build",
      identitySource: "manifest",
      locale: "ar",
    }),
  }),
  env,
);
assert.equal(response.status, 200);
const betaInstallPut = env.KV.puts
  .filter((entry) => entry.key === "install:testinstall1234")
  .at(-1);
assert.equal(JSON.parse(betaInstallPut.value).channel, "beta");
assert.equal(JSON.parse(betaInstallPut.value).environment, "web");
env.KV.map.set(
  "install:android:testinstall1234",
  JSON.stringify({
    environment: "android",
    channel: "stable",
    platform: "android",
    arch: "arm64",
    version: appVersion,
    firstSeen: 1,
    lastSeen: 1,
  }),
);

sent.length = 0;
response = await worker.fetch(webhook("/dev"), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /مسجلة: <b>1<\/b>/);
assert.match(sent[0].text, /بيتا: <b>1<\/b>/);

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

const sidecarStats = {
  format: "daftar-al-duyun-stats",
  version: 1,
  generatedAt: "2026-12-07T12:00:00.000Z",
  currency: "SDG",
  totals: { net: 1250, owedToMe: 2000, owedByMe: 750 },
  counts: {
    contacts: 4,
    debts: 6,
    payments: 3,
    openDebts: 5,
    overdueDebts: 1,
  },
};
const uploadForm = new FormData();
uploadForm.append(
  "file",
  new File([JSON.stringify({ hello: "world" })], "db-88.json", {
    type: "application/json",
  }),
);
uploadForm.append("kind", "database");
uploadForm.append("fileName", "db-88.json");
uploadForm.append("caption", "قاعدة بيانات دفتر الديون");
uploadForm.append("stats", JSON.stringify(sidecarStats));
response = await worker.fetch(
  new Request("https://worker.test/api/backup", {
    method: "POST",
    headers: { Authorization: "Bearer token-88" },
    body: uploadForm,
  }),
  env,
);
assert.equal(response.status, 200);
const uploaded = await response.json();
assert.equal(uploaded.backup.chatId, "88");
assert.equal(uploaded.backup.telegramChatId, "88");
const archived = documents.at(-1);
assert.equal(archived.chatId, "88");
assert.match(archived.caption, /DAD-OWNER:88/);
assert.match(archived.caption, /DAD-KIND:database/);
assert.match(archived.caption, /Test User|Other User/);
const storedSidecar = JSON.parse(env.KV.map.get("stats:88"));
assert.equal(storedSidecar.totals.net, 1250);
assert.equal(storedSidecar.source.messageId, "9");
response = await worker.fetch(summaryRequest(init88), env);
assert.equal(response.status, 200);
const summaryWithoutDataset = await response.json();
assert.equal(summaryWithoutDataset.data, null);
assert.equal(summaryWithoutDataset.needsSummary, true);

sent.length = 0;
response = await worker.fetch(webhook("/stats", 88), env);
assert.equal(response.status, 200);
assert.match(sent[0].text, /إحصائيات دفتر الديون/);
assert.match(sent[0].text, /1,250/);

response = await worker.fetch(
  new Request("https://worker.test/api/backup/9", {
    method: "DELETE",
    headers: { Authorization: "Bearer token-88" },
  }),
  env,
);
assert.equal(response.status, 200);
assert.equal(env.KV.map.has("stats:88"), false);

const summaryPayload = {
  format: "daftar-al-duyun-miniapp-summary",
  version: 1,
  generatedAt: "2026-12-07T12:30:00.000Z",
  appVersion: appVersion,
  currency: "SDG",
  counts: {
    contacts: 2,
    debts: 3,
    openDebts: 2,
    settledDebts: 1,
    overdueDebts: 1,
    dueSoonDebts: 0,
    payments: 3,
  },
  totals: {
    owedToMe: 700,
    owedByMe: 400,
    net: 300,
    paymentsIn: 600,
    paymentsOut: 0,
    volume: 1700,
  },
  activity: { lastDebtAt: "2026-03-01", lastPaymentAt: "2026-03-05" },
  backup: { provider: "dropbox", lastBackupAt: "2026-12-07T12:00:00.000Z", status: "linked" },
  notifications: { enabled: true },
  contacts: [{ n: "must-not-be-stored" }],
  debts: [{ desc: "must-not-be-stored" }],
};
response = await worker.fetch(
  new Request("https://worker.test/api/miniapp/summary", {
    method: "POST",
    headers: {
      Authorization: "Bearer token-77",
      "content-type": "application/json",
    },
    body: JSON.stringify({ summary: summaryPayload }),
  }),
  env,
);
assert.equal(response.status, 200);
const uploadedSummary = await response.json();
assert.equal(uploadedSummary.summary.totals.net, 300);
const storedSummary = JSON.parse(env.KV.map.get("miniapp-summary:77"));
assert.equal(storedSummary.counts.openDebts, 2);
assert.equal(storedSummary.contacts, undefined);
assert.equal(storedSummary.debts, undefined);
assert.ok(!JSON.stringify(storedSummary).includes("must-not-be-stored"));

response = await worker.fetch(summaryRequest(init77), env);
assert.equal(response.status, 200);
const summaryOnly = await response.json();
assert.equal(summaryOnly.summary.totals.net, 300);
assert.equal(summaryOnly.summary.backup.status, "linked");
assert.equal(summaryOnly.data, null);
assert.ok(!JSON.stringify(summaryOnly).includes("أحمد"));
assert.ok(!JSON.stringify(summaryOnly).includes("must-not-be-stored"));

response = await worker.fetch(
  new Request("https://worker.test/api/miniapp/summary", {
    method: "POST",
    headers: {
      Authorization: "Bearer token-77",
      "content-type": "application/json",
    },
    body: JSON.stringify({ summary: { format: "wrong" } }),
  }),
  env,
);
assert.equal(response.status, 400);
assert.equal((await response.json()).code, "invalid_summary");

console.log(
  "ok - Mini App validates initData, isolates beta data, serves /app and /app-beta, indexes D1 snapshots, and stores per-user stats sidecars",
);
console.log(
  "ok - Mini App stores aggregate summaries without names, notes, or full ledger data",
);
