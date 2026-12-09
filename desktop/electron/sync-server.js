const http = require("node:http");
const os = require("node:os");
const { URL } = require("node:url");

const MAX_ENVELOPE_BYTES = 20 * 1024 * 1024;
const MAX_ACK_BYTES = 8 * 1024;

const virtualInterface = /(docker|veth|br-|vmnet|vbox|virtual|tun|tap|wg\d*|wireguard|tailscale|zerotier|zt\d*|hamachi|utun|loopback|vethernet)/i;
const physicalInterface = /(wi-?fi|wlan|wireless|ethernet|eth|en\d|enp|ens|wlp)/i;

const lanAddress = () => {
  const interfaces = os.networkInterfaces();
  const candidates = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      candidates.push({
        address: entry.address,
        score: virtualInterface.test(name)
          ? 0
          : physicalInterface.test(name)
            ? 2
            : 1,
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.address || "127.0.0.1";
};

const envelopeSize = (envelope) => {
  try {
    return Buffer.byteLength(JSON.stringify(envelope), "utf8");
  } catch (error) {
    return Infinity;
  }
};

const validEnvelope = (envelope) =>
  envelope &&
  typeof envelope === "object" &&
  envelope.format === "daftar-al-duyun-sync-envelope" &&
  envelope.version === 1 &&
  typeof envelope.snapshotId === "string" &&
  typeof envelope.nonce === "string" &&
  typeof envelope.data === "string" &&
  envelopeSize(envelope) <= MAX_ENVELOPE_BYTES;

const startSyncServer = ({
  code,
  envelope,
  deviceName = "",
  appVersion = "",
  port = 0,
} = {}) =>
  new Promise((resolve, reject) => {
    const pairingCode = String(code || "");
    if (!/^\d{4,12}$/.test(pairingCode))
      return reject(new Error("رمز مزامنة غير صالح"));
    if (!validEnvelope(envelope))
      return reject(new Error("لقطة المزامنة غير صالحة"));

    const state = { code: pairingCode, envelope, incoming: null, incomingAt: 0 };
    const failures = new Map();
    const readJson = (request, limit) =>
      new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        request.on("data", (chunk) => {
          size += chunk.length;
          if (size > limit) {
            reject(new Error("payload too large"));
            request.destroy();
            return;
          }
          chunks.push(chunk);
        });
        request.on("end", () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          } catch (error) {
            reject(new Error("invalid json"));
          }
        });
        request.on("error", reject);
      });
    const server = http.createServer(async (request, response) => {
      const headers = {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type",
        "cache-control": "no-store",
        "content-type": "application/json; charset=utf-8",
      };
      const send = (status, payload) => {
        response.writeHead(status, headers);
        response.end(JSON.stringify(payload));
      };
      if (request.method === "OPTIONS") return send(204, {});
      let url;
      try {
        url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
      } catch (error) {
        return send(400, { ok: false, error: "bad request" });
      }
      const client = request.socket.remoteAddress || "unknown";
      const verifyCode = () => {
        const now = Date.now();
        const failure = failures.get(client);
        if (failure && failure.reset > now && failure.count >= 20)
          return "limited";
        if (url.searchParams.get("code") !== state.code) {
          const next =
            !failure || failure.reset <= now
              ? { count: 1, reset: now + 60000 }
              : { ...failure, count: failure.count + 1 };
          failures.set(client, next);
          return "rejected";
        }
        failures.delete(client);
        return "ok";
      };
      if (request.method === "GET" && url.pathname === "/sync/info") {
        const status = verifyCode();
        if (status === "limited")
          return send(429, { ok: false, error: "too many attempts" });
        if (status === "rejected")
          return send(403, { ok: false, error: "pairing code rejected" });
        return send(200, {
          ok: true,
          name: deviceName,
          version: appVersion,
          hasSnapshot: Boolean(state.envelope),
          snapshotId: state.envelope?.snapshotId || "",
          createdAt: state.envelope?.createdAt || "",
          hash: state.envelope?.hash || "",
          hasIncoming: Boolean(state.incoming),
          incomingSnapshotId: state.incoming?.snapshotId || "",
        });
      }
      if (request.method === "GET" && url.pathname === "/sync/snapshot") {
        const status = verifyCode();
        if (status === "limited")
          return send(429, { ok: false, error: "too many attempts" });
        if (status === "rejected")
          return send(403, { ok: false, error: "pairing code rejected" });
        if (!state.envelope)
          return send(404, { ok: false, error: "snapshot unavailable" });
        return send(200, state.envelope);
      }
      if (request.method === "POST" && url.pathname === "/sync/push") {
        const status = verifyCode();
        if (status === "limited")
          return send(429, { ok: false, error: "too many attempts" });
        if (status === "rejected")
          return send(403, { ok: false, error: "pairing code rejected" });
        let envelope;
        try {
          envelope = await readJson(request, MAX_ENVELOPE_BYTES);
        } catch (error) {
          return send(413, { ok: false, error: "invalid envelope" });
        }
        if (!validEnvelope(envelope))
          return send(400, { ok: false, error: "invalid envelope" });
        state.incoming = envelope;
        state.incomingAt = Date.now();
        return send(202, {
          ok: true,
          snapshotId: envelope.snapshotId,
          receivedAt: new Date(state.incomingAt).toISOString(),
        });
      }
      if (request.method === "GET" && url.pathname === "/sync/incoming") {
        const status = verifyCode();
        if (status === "limited")
          return send(429, { ok: false, error: "too many attempts" });
        if (status === "rejected")
          return send(403, { ok: false, error: "pairing code rejected" });
        if (!state.incoming)
          return send(404, { ok: false, error: "incoming snapshot unavailable" });
        return send(200, state.incoming);
      }
      if (request.method === "POST" && url.pathname === "/sync/incoming/clear") {
        const status = verifyCode();
        if (status === "limited")
          return send(429, { ok: false, error: "too many attempts" });
        if (status === "rejected")
          return send(403, { ok: false, error: "pairing code rejected" });
        state.incoming = null;
        state.incomingAt = 0;
        return send(200, { ok: true });
      }
      if (request.method === "POST" && url.pathname === "/sync/ack") {
        let size = 0;
        request.on("data", (chunk) => {
          size += chunk.length;
          if (size > MAX_ACK_BYTES) request.destroy();
        });
        request.on("end", () => send(200, { ok: true }));
        request.on("error", () => {});
        return;
      }
      return send(404, { ok: false, error: "not found" });
    });

    server.on("error", reject);
    server.listen(port, "0.0.0.0", () => {
      const address = server.address();
      const controller = {
        server,
        port: address.port,
        host: lanAddress(),
        code: state.code,
        info: () => ({
          host: controller.host,
          port: controller.port,
          code: state.code,
          snapshotId: state.envelope?.snapshotId || "",
          hasIncoming: Boolean(state.incoming),
        }),
        update: ({ envelope: next, code: nextCode } = {}) => {
          if (next !== undefined) {
            if (!validEnvelope(next))
              throw new Error("لقطة المزامنة غير صالحة");
            state.envelope = next;
          }
          if (nextCode !== undefined) {
            const clean = String(nextCode);
            if (!/^\d{4,12}$/.test(clean))
              throw new Error("رمز مزامنة غير صالح");
            state.code = clean;
          }
          return controller.info();
        },
        stop: () =>
          new Promise((done) => {
            if (!server.listening) return done();
            server.close(() => done());
          }),
      };
      resolve(controller);
    });
  });

module.exports = { lanAddress, startSyncServer };
