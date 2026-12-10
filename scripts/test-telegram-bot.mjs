import assert from "node:assert/strict";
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
    const keys = [...this.map.keys()]
      .filter((key) => key.startsWith(prefix))
      .sort()
      .slice(0, limit)
      .map((name) => ({ name }));
    return { keys };
  }
}

const sent = [];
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

globalThis.fetch = async (url, options = {}) => {
  const target = String(url);
  if (target.includes("/sendMessage")) {
    const body = JSON.parse(options.body || "{}");
    sent.push({ chatId: String(body.chat_id), text: String(body.text) });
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
  BOT_USERNAME: "DaftarAlDuyunBot",
  KV: new MemoryKV([
    ["chat:77:device-token", "1"],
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
let response = await worker.fetch(webhook("/stats"), env);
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

await env.KV.put(
  "link:ABCD2345",
  JSON.stringify({ createdAt: Date.now() }),
);
sent.length = 0;
response = await worker.fetch(webhook("/start ABCD2345"), env);
assert.equal(response.status, 200);
assert.ok(sent.some((message) => /تم استلام كود الربط/.test(message.text)));
assert.ok(env.KV.map.get("link:ABCD2345"));
sent.length = 0;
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
assert.ok(sent.some((message) => /تم ربط دفتر الديون/.test(message.text)));

console.log("ok - Telegram bot stats are restricted to the linked private chat");
