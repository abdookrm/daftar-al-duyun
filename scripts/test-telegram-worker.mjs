import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { TELEGRAM_MAX_BACKUP_BYTES } from "../src/cloud-config.js";
import { encryptBackupState } from "../src/backup-crypto.js";
import {
  cancelTelegramLink,
  cleanupTelegramFiles,
  deleteTelegramMessage,
  downloadTelegramBackup,
  downloadTelegramStats,
  getTelegramStatus,
  listTelegramBackups,
  pollTelegramLink,
  sendErrorLog,
  startTelegramLink,
  telegramWorkerUrl,
  requireTelegramWorkerUrl,
  unlinkTelegramWorker,
  uploadWorkerFile,
  validateTelegramWorker,
  apiPath,
} from "../src/telegram-worker.js";

assert.equal(apiPath("/api/backups?kind=database"), "/api/backups?kind=database");
assert.equal(
  apiPath("/api/backups?kind=database", "beta"),
  "/api/backups?kind=database",
);
assert.equal(apiPath("/api/backup/17", "beta"), "/api/backup/17");
assert.equal(apiPath("/api/status", "beta"), "/api/status");
assert.equal(
  apiPath("/api/cloud/v2/snapshot/latest", "beta"),
  "/api/cloud/v2/snapshot/latest",
);

const WORKER = "https://worker.test";
const TOKEN = "device-token";
assert.equal(telegramWorkerUrl("https://worker.test/"), WORKER);
assert.equal(
  telegramWorkerUrl("http://evil.test"),
  "https://daftar-telegram-worker.abdookrm.workers.dev",
);
assert.equal(telegramWorkerUrl("http://localhost:8787/"), "http://localhost:8787");
assert.throws(() => requireTelegramWorkerUrl("http://evil.test"), /HTTPS/);

const backupState = { contacts: [], debts: [], pays: [] };
const stats = {
  format: "daftar-al-duyun-stats",
  version: 1,
  generatedAt: "2026-12-07T12:00:00.000Z",
  totals: { owed: 0, owing: 0, net: 0 },
  counts: { contacts: 0, debts: 0, pays: 0 },
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

const calls = [];
const backups = [
  {
    messageId: "17",
    chatId: "77",
    kind: "database",
    fileId: "old-db",
    fileName: "daftar-al-duyun-db-2026-12-05.json",
    date: "1765000000",
    caption: "",
  },
  {
    messageId: "19",
    chatId: "77",
    kind: "database",
    fileId: "new-db",
    fileName: "daftar-al-duyun-db-2026-12-06.json",
    date: "1765100000",
    caption: "",
  },
  {
    messageId: "21",
    chatId: "77",
    kind: "stats",
    fileId: "stats-file",
    fileName: "daftar-al-duyun-stats-2026-12-07.json",
    date: "1765200000",
    caption: "",
  },
];

const encryptedBackup = await encryptBackupState(backupState, "1234", {
  salt: randomBytes(16),
  nonce: randomBytes(24),
});

globalThis.fetch = async (url, options = {}) => {
  const target = String(url);
  const method = options.method || "GET";
  calls.push({ url: target, method, options });
  if (target === `${WORKER}/api/developer/error-log`) {
    const body = JSON.parse(options.body);
    assert.equal(body.log, "error log text");
    assert.equal(body.appVersion, "1.4.7");
    assert.equal(body.platform, "android");
    assert.equal(body.locale, "ar");
    return json({ ok: true, sent: true, messageId: 42 });
  }
  if (target === `${WORKER}/api/link/start`) {
    if (options.body) {
      const body = JSON.parse(options.body);
      assert.match(body.clientSecret, /^client-secret-/);
      if (body.platform) assert.equal(body.platform, "android");
      if (body.appVersion) assert.equal(body.appVersion, "1.4.7");
    }
    return json({
      ok: true,
      code: "ABCD2345",
      url: "https://t.me/abdooledgerbot?start=ABCD2345",
      appUrl: "https://t.me/abdooledgerbot?startapp=ABCD2345",
      expiresIn: 600,
    });
  }
  if (target.startsWith(`${WORKER}/api/link/status?code=ABCD2345`))
    return json({
      ok: true,
      linked: true,
      deviceToken: TOKEN,
      chat: { chatId: "77", userId: "77", name: "Test User", title: "Test", firstName: "Test", lastName: "User", username: "tester", avatar: "data:image/jpeg;base64,AA==" },
    });
  if (target === `${WORKER}/api/link/cancel`)
    return json({ ok: true, cancelled: true });
  if (target === `${WORKER}/api/me`)
    return json({
      ok: true,
      chat: { chatId: "77", userId: "77", name: "Test User", title: "Test", firstName: "Test", lastName: "User", username: "tester", avatar: "data:image/jpeg;base64,AA==" },
    });
  if (target === `${WORKER}/api/status`)
    return json({
      ok: true,
      linked: true,
      chat: { chatId: "77", userId: "77", name: "Test User", title: "Test", firstName: "Test", lastName: "User", username: "tester", avatar: "" },
      database: {
        messageId: "19",
        fileId: "new-db",
        fileName: "daftar-al-duyun-db-2026-12-06.json",
        date: "1765100000",
        ageDays: 1,
      },
      stats: {
        messageId: "21",
        fileId: "stats-file",
        fileName: "daftar-al-duyun-stats-2026-12-07.json",
        date: "1765200000",
        ageDays: 0,
      },
    });
  if (target === `${WORKER}/api/backups?kind=database`)
    return json({ ok: true, backups: backups.slice(0, 2) });
  if (target === `${WORKER}/api/backups?kind=stats`)
    return json({ ok: true, backups: [backups[2]] });
  if (
    target === `${WORKER}/api/backups?kind=` ||
    target === `${WORKER}/api/backups`
  )
    return json({ ok: true, backups });
  if (target === `${WORKER}/api/backup/19`)
    return new Response(JSON.stringify(backupState), { status: 200 });
  if (target === `${WORKER}/api/backup/31`)
    return new Response(JSON.stringify(encryptedBackup), { status: 200 });
  if (target === `${WORKER}/api/backup/21`)
    return new Response(JSON.stringify(stats), { status: 200 });
  if (target === `${WORKER}/api/backup/17` && method === "DELETE")
    return json({ ok: true, deleted: true });
  if (target === `${WORKER}/api/unlink`)
    return json({ ok: true, unlinked: true });
  if (target === `${WORKER}/api/backup` && method === "POST") {
    const form = options.body;
    assert.ok(form instanceof FormData);
    assert.ok(form.get("file"));
    assert.equal(form.get("kind"), "database");
    assert.equal(JSON.parse(form.get("stats")).totals.net, 1250);
    return json({
      ok: true,
      backup: {
        messageId: "30",
        chatId: "77",
        kind: "database",
        fileId: "uploaded",
        fileName: form.get("fileName"),
        date: "1765300000",
        caption: form.get("caption") || "",
      },
      messageId: "30",
      fileId: "uploaded",
    });
  }
  throw new Error(`unexpected ${method} ${target}`);
};

const started = await startTelegramLink(WORKER);
assert.equal(started.code, "ABCD2345");
assert.match(started.url, /abdooledgerbot/);
assert.match(started.appUrl, /startapp=ABCD2345/);

const secretStarted = await startTelegramLink(
  WORKER,
  "client-secret-1234567890",
);
assert.equal(secretStarted.code, "ABCD2345");

const contextualStarted = await startTelegramLink(
  WORKER,
  "client-secret-1234567890",
  { platform: "android", appVersion: "1.4.7" },
);
assert.equal(contextualStarted.code, "ABCD2345");

const linked = await pollTelegramLink(
  WORKER,
  "abcd2345",
  "client-secret-1234567890",
);
assert.equal(linked.linked, true);
assert.equal(linked.deviceToken, TOKEN);
assert.equal(linked.chat.title, "Test");
assert.equal(linked.chat.userId, "77");
assert.equal(linked.chat.name, "Test User");
assert.equal(linked.chat.avatar, "data:image/jpeg;base64,AA==");

const me = await validateTelegramWorker(WORKER, TOKEN);
assert.equal(me.chatId, "77");
assert.equal(me.username, "tester");
assert.equal(me.userId, "77");
assert.equal(me.name, "Test User");
assert.equal(me.avatar, "data:image/jpeg;base64,AA==");

const status = await getTelegramStatus(WORKER, TOKEN);
assert.equal(status.database.messageId, "19");
assert.equal(status.database.ageDays, 1);
assert.equal(status.stats.fileName, "daftar-al-duyun-stats-2026-12-07.json");

await assert.rejects(
  () =>
    uploadWorkerFile({
      workerUrl: WORKER,
      deviceToken: TOKEN,
      file: { size: TELEGRAM_MAX_BACKUP_BYTES + 1 },
    }),
  /8 ميجابايت/,
);

const uploaded = await uploadWorkerFile({
  workerUrl: WORKER,
  deviceToken: TOKEN,
  file: new Blob([JSON.stringify(backupState)], {
    type: "application/json",
  }),
  fileName: "daftar-al-duyun-db-2026-12-07.json",
  caption: "backup",
  stats: { totals: { net: 1250 } },
});
assert.equal(uploaded.message_id, 30);
assert.equal(uploaded.document.file_id, "uploaded");

const databases = await listTelegramBackups({
  workerUrl: WORKER,
  deviceToken: TOKEN,
});
assert.equal(databases.length, 2);
assert.equal(databases[1].messageId, "19");

const downloaded = await downloadTelegramBackup({
  workerUrl: WORKER,
  deviceToken: TOKEN,
  fileId: "new-db",
});
assert.equal(downloaded.messageId, "19");
assert.deepEqual(downloaded.state, backupState);
assert.equal(downloaded.encrypted, false);
const encryptedDownloaded = await downloadTelegramBackup({
  workerUrl: WORKER,
  deviceToken: TOKEN,
  messageId: "31",
  pin: "1234",
});
assert.equal(encryptedDownloaded.encrypted, true);
assert.deepEqual(encryptedDownloaded.state, backupState);
await assert.rejects(
  () =>
    downloadTelegramBackup({
      workerUrl: WORKER,
      deviceToken: TOKEN,
      messageId: "31",
      pin: "9999",
    }),
  /PIN/,
);

const downloadedStats = await downloadTelegramStats({
  workerUrl: WORKER,
  deviceToken: TOKEN,
});
assert.equal(downloadedStats.messageId, "21");
assert.equal(downloadedStats.stats.format, "daftar-al-duyun-stats");

const cleaned = await cleanupTelegramFiles({
  workerUrl: WORKER,
  deviceToken: TOKEN,
  history: [],
});
assert.equal(cleaned.deleted, 1);
assert.equal(cleaned.failed, 0);
assert.equal(cleaned.kept.database.messageId, "19");
assert.equal(cleaned.kept.stats.messageId, "21");

assert.equal(
  await deleteTelegramMessage({
    workerUrl: WORKER,
    deviceToken: TOKEN,
    messageId: "17",
  }),
  true,
);
assert.equal(
  await unlinkTelegramWorker({ workerUrl: WORKER, deviceToken: TOKEN }),
  true,
);
assert.equal(
  await cancelTelegramLink(
    WORKER,
    "ABCD2345",
    "client-secret-1234567890",
  ),
  true,
);

const errorLog = await sendErrorLog(WORKER, "error log text", {
  appVersion: "1.4.7",
  platform: "android",
  locale: "ar",
});
assert.equal(errorLog.sent, true);
assert.equal(errorLog.messageId, 42);

assert.equal(
  telegramWorkerUrl("worker.example.com/"),
  "https://worker.example.com",
);
assert.equal(
  telegramWorkerUrl("https://worker.test///"),
  "https://worker.test",
);
assert.equal(telegramWorkerUrl(""), telegramWorkerUrl(undefined));

console.log(
  "ok - Telegram Worker client link, upload, list, download, cleanup, and unlink",
);
