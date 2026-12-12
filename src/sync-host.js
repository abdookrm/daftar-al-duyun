import * as Network from "expo-network";
import TcpSocket from "react-native-tcp-socket";
import { SYNC_DEFAULT_PORT, SYNC_MAX_ENVELOPE_BYTES } from "./cloud-config";
import { createSyncGuard } from "./sync-guard.js";

const HEADER_END = "\r\n\r\n";

const utf8Length = (value) => {
  try {
    return new TextEncoder().encode(String(value)).length;
  } catch (error) {
    return encodeURIComponent(String(value)).replace(/%[0-9A-F]{2}/gi, "x").length;
  }
};

const envelopeSize = (envelope) => {
  try {
    return utf8Length(JSON.stringify(envelope));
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
  envelopeSize(envelope) <= SYNC_MAX_ENVELOPE_BYTES;

const decodeQueryPart = (value) => {
  try {
    return decodeURIComponent(value);
  } catch (error) {
    return value;
  }
};

const parseTarget = (target) => {
  const raw = String(target || "/");
  const index = raw.indexOf("?");
  const pathname = index >= 0 ? raw.slice(0, index) : raw;
  const query = new Map();
  if (index >= 0) {
    for (const part of raw.slice(index + 1).split("&")) {
      if (!part) continue;
      const [key, value = ""] = part.split("=");
      query.set(decodeQueryPart(key), decodeQueryPart(value));
    }
  }
  return { pathname, query };
};

const socketText = (data) => {
  if (typeof data === "string") return data;
  if (data?.toString) return data.toString("utf8");
  try {
    return new TextDecoder().decode(data);
  } catch (error) {
    return String(data);
  }
};

const lanAddress = async () => {
  try {
    const address = await Network.getIpAddressAsync();
    if (address && address !== "0.0.0.0") return address;
  } catch (error) {}
  return "127.0.0.1";
};

const listenServer = (port, onConnection) =>
  new Promise((resolve, reject) => {
    const server = TcpSocket.createServer(onConnection);
    const timer = setTimeout(() => {
      server.close?.();
      reject(new Error("انتهت مهلة بدء الاستقبال."));
    }, 5000);
    const fail = (error) => {
      clearTimeout(timer);
      server.close?.();
      reject(error);
    };
    server.once("error", fail);
    server.once("listening", () => {
      clearTimeout(timer);
      server.removeListener("error", fail);
      server.on("error", () => {});
      resolve(server);
    });
    server.listen({ port, host: "0.0.0.0" });
  });

export const canHostSync = () => true;

export const startSyncHost = async ({
  code,
  envelope,
  deviceName = "",
  appVersion = "",
  port = SYNC_DEFAULT_PORT,
}) => {
  const pairingCode = String(code || "");
  if (!/^\d{4,12}$/.test(pairingCode))
    throw new Error("رمز مزامنة غير صالح");
  if (!validEnvelope(envelope))
    throw new Error("لقطة المزامنة غير صالحة");

  const state = { code: pairingCode, envelope, incoming: null, incomingAt: 0 };
  const guards = new Map();
  const guardFor = (socket) => {
    const key = String(socket?.remoteAddress || "unknown");
    if (!guards.has(key)) guards.set(key, createSyncGuard());
    return guards.get(key);
  };
  const statusText = {
    200: "OK",
    202: "Accepted",
    400: "Bad Request",
    403: "Forbidden",
    404: "Not Found",
    413: "Payload Too Large",
    429: "Too Many Requests",
  };
  const send = (socket, status, payload) => {
    const body = JSON.stringify(payload);
    socket.end(
      [
        `HTTP/1.1 ${status} ${statusText[status] || "Bad Request"}`,
        "content-type: application/json; charset=utf-8",
        "cache-control: no-store",
        "access-control-allow-origin: *",
        "access-control-allow-methods: GET, POST, OPTIONS",
        "access-control-allow-headers: content-type",
        `content-length: ${utf8Length(body)}`,
        "connection: close",
        "",
        body,
      ].join("\r\n"),
    );
  };
  const checkCode = (query, socket) =>
    guardFor(socket).verify(String(query.get("code") || "") === state.code);

  const handle = (socket) => {
    let buffer = "";
    socket.setEncoding?.("utf8");
    const onData = (data) => {
      buffer += socketText(data);
      const headerEnd = buffer.indexOf(HEADER_END);
      if (headerEnd < 0) {
        if (buffer.length > SYNC_MAX_ENVELOPE_BYTES + 64 * 1024) {
          socket.removeListener("data", onData);
          return send(socket, 413, { ok: false, error: "request too large" });
        }
        return;
      }
      const header = buffer.slice(0, headerEnd);
      const lines = header.split("\r\n");
      const [method, target] = lines[0].split(" ");
      const contentLength = lines
        .slice(1)
        .map((line) => line.split(":"))
        .find(([name]) => String(name).toLowerCase() === "content-length");
      const length = Math.max(0, Number(contentLength?.[1] || 0) || 0);
      const bodyStart = headerEnd + HEADER_END.length;
      if (length > SYNC_MAX_ENVELOPE_BYTES) {
        socket.removeListener("data", onData);
        return send(socket, 413, { ok: false, error: "request too large" });
      }
      if (buffer.length < bodyStart + length) return;
      socket.removeListener("data", onData);
      const body = buffer.slice(bodyStart, bodyStart + length);
      const { pathname, query } = parseTarget(target);
      if (method === "OPTIONS") return send(socket, 200, { ok: true });
      const codeStatus = checkCode(query, socket);
      if (codeStatus === "limited")
        return send(socket, 429, { ok: false, error: "too many attempts" });
      if (codeStatus === "rejected")
        return send(socket, 403, { ok: false, error: "pairing code rejected" });
      if (method === "GET" && pathname === "/sync/info")
        return send(socket, 200, {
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
      if (method === "GET" && pathname === "/sync/snapshot")
        return send(socket, 200, state.envelope);
      if (method === "POST" && pathname === "/sync/push") {
        let next;
        try {
          next = JSON.parse(body);
        } catch (error) {
          return send(socket, 400, { ok: false, error: "invalid envelope" });
        }
        if (!validEnvelope(next))
          return send(socket, 400, { ok: false, error: "invalid envelope" });
        state.incoming = next;
        state.incomingAt = Date.now();
        return send(socket, 202, {
          ok: true,
          snapshotId: next.snapshotId,
          receivedAt: new Date(state.incomingAt).toISOString(),
        });
      }
      if (method === "GET" && pathname === "/sync/incoming") {
        if (!state.incoming)
          return send(socket, 404, {
            ok: false,
            error: "incoming snapshot unavailable",
          });
        return send(socket, 200, state.incoming);
      }
      if (method === "POST" && pathname === "/sync/incoming/clear") {
        state.incoming = null;
        state.incomingAt = 0;
        return send(socket, 200, { ok: true });
      }
      if (method === "POST" && pathname === "/sync/ack")
        return send(socket, 200, { ok: true });
      return send(socket, 404, { ok: false, error: "not found" });
    };
    socket.on("data", onData);
    socket.on("error", () => {});
  };

  let server;
  try {
    server = await listenServer(port, handle);
  } catch (error) {
    server = await listenServer(0, handle);
  }
  const address = server.address?.() || {};
  const host = await lanAddress();
  const controller = {
    host,
    port: Number(address.port) || port,
    code: state.code,
    info: () => ({
      host,
      port: controller.port,
      code: state.code,
      snapshotId: state.envelope?.snapshotId || "",
      hasIncoming: Boolean(state.incoming),
    }),
    update: ({ envelope: next, code: nextCode } = {}) => {
      if (next !== undefined) {
        if (!validEnvelope(next)) throw new Error("لقطة المزامنة غير صالحة");
        state.envelope = next;
      }
      if (nextCode !== undefined) {
        const clean = String(nextCode);
        if (!/^\d{4,12}$/.test(clean))
          throw new Error("رمز مزامنة غير صالح");
        state.code = clean;
        guards.clear();
      }
      return controller.info();
    },
    stop: () =>
      new Promise((resolve) => {
        try {
          server.close(() => resolve());
        } catch (error) {
          resolve();
        }
      }),
  };
  return controller;
};
