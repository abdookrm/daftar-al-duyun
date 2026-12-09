import assert from "node:assert/strict";
import { startSyncServer } from "../desktop/electron/sync-server.js";

const envelope = {
  format: "daftar-al-duyun-sync-envelope",
  version: 1,
  snapshotId: "abc123",
  createdAt: "2026-12-07T00:00:00.000Z",
  hash: "hash",
  nonce: "nonce",
  data: "data",
};

const server = await startSyncServer({
  code: "123456",
  envelope,
  deviceName: "desktop",
  appVersion: "1.0.13",
});
try {
  const base = `http://127.0.0.1:${server.port}`;
  const unauthenticatedInfo = await fetch(`${base}/sync/info`);
  assert.equal(unauthenticatedInfo.status, 403);
  const info = await (await fetch(`${base}/sync/info?code=123456`)).json();
  assert.equal(info.ok, true);
  assert.equal(info.name, "desktop");
  assert.equal(info.snapshotId, "abc123");

  const denied = await fetch(`${base}/sync/snapshot?code=000000`);
  assert.equal(denied.status, 403);

  for (let i = 0; i < 20; i += 1)
    await fetch(`${base}/sync/snapshot?code=000000`);
  const limited = await fetch(`${base}/sync/snapshot?code=123456`);
  assert.equal(limited.status, 429);

  await server.stop();
  const fresh = await startSyncServer({ code: "123456", envelope, deviceName: "desktop" });
  const snapshot = await (await fetch(`http://127.0.0.1:${fresh.port}/sync/snapshot?code=123456`)).json();
  assert.deepEqual(snapshot, envelope);

  const next = { ...envelope, snapshotId: "next" };
  fresh.update({ envelope: next });
  const updated = await (await fetch(`http://127.0.0.1:${fresh.port}/sync/snapshot?code=123456`)).json();
  assert.equal(updated.snapshotId, "next");

  const ack = await fetch(`http://127.0.0.1:${fresh.port}/sync/ack`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ snapshotId: "next" }),
  });
  assert.equal(ack.status, 200);

  const pushed = { ...envelope, snapshotId: "pushed" };
  const push = await fetch(
    `http://127.0.0.1:${fresh.port}/sync/push?code=123456`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(pushed),
    },
  );
  assert.equal(push.status, 202);
  const incoming = await (
    await fetch(`http://127.0.0.1:${fresh.port}/sync/incoming?code=123456`)
  ).json();
  assert.equal(incoming.snapshotId, "pushed");
  const cleared = await fetch(
    `http://127.0.0.1:${fresh.port}/sync/incoming/clear?code=123456`,
    { method: "POST" },
  );
  assert.equal(cleared.status, 200);
  const missing = await fetch(
    `http://127.0.0.1:${fresh.port}/sync/incoming?code=123456`,
  );
  assert.equal(missing.status, 404);
  await fresh.stop();
} finally {
  await server.stop();
}

console.log("ok - local sync HTTP server, pairing code, and update");
