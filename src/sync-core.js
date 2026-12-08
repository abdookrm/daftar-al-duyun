import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { PAIRING_FORMAT, PAIRING_VERSION } from "./pairing-core.js";

export const SYNC_FORMAT = "daftar-al-duyun-sync";
export const SYNC_VERSION = 1;
export const SYNC_TRANSPORT_FORMAT = "daftar-al-duyun-sync-envelope";

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const utf8ToBytes = (value) => {
  const text = String(value);
  const bytes = [];
  for (let i = 0; i < text.length; i += 1) {
    let code = text.codePointAt(i);
    if (code > 0xffff) i += 1;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000)
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63),
      );
    else
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 63),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63),
      );
  }
  return new Uint8Array(bytes);
};

const bytesToUtf8 = (bytes) => {
  let text = "";
  for (let i = 0; i < bytes.length; ) {
    const first = bytes[i];
    let code;
    let size;
    if (first < 0x80) {
      code = first;
      size = 1;
    } else if ((first & 0xe0) === 0xc0) {
      code = first & 31;
      size = 2;
    } else if ((first & 0xf0) === 0xe0) {
      code = first & 15;
      size = 3;
    } else if ((first & 0xf8) === 0xf0) {
      code = first & 7;
      size = 4;
    } else {
      throw new Error("UTF-8 غير صالح");
    }
    if (i + size > bytes.length) throw new Error("UTF-8 غير صالح");
    for (let j = 1; j < size; j += 1) {
      const next = bytes[i + j];
      if ((next & 0xc0) !== 0x80) throw new Error("UTF-8 غير صالح");
      code = (code << 6) | (next & 63);
    }
    text += String.fromCodePoint(code);
    i += size;
  }
  return text;
};

const base64UrlEncode = (bytes) => {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? B64[n & 63] : "=";
  }
  return out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const base64UrlDecode = (value) => {
  const text = String(value || "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = text + "=".repeat((4 - (text.length % 4)) % 4);
  const bytes = [];
  for (let i = 0; i < padded.length; i += 4) {
    const chunk = padded.slice(i, i + 4);
    const n =
      (B64.indexOf(chunk[0]) << 18) |
      (B64.indexOf(chunk[1]) << 12) |
      ((chunk[2] === "=" ? 0 : B64.indexOf(chunk[2])) << 6) |
      (chunk[3] === "=" ? 0 : B64.indexOf(chunk[3]));
    bytes.push((n >> 16) & 255);
    if (chunk[2] !== "=") bytes.push((n >> 8) & 255);
    if (chunk[3] !== "=") bytes.push(n & 255);
  }
  return new Uint8Array(bytes);
};

const stateForSync = (state) => ({
  schemaVersion: Number(state?.schemaVersion) || 1,
  settings: { currency: String(state?.settings?.currency || "SDG") },
  contacts: Array.isArray(state?.contacts) ? state.contacts : [],
  debts: Array.isArray(state?.debts) ? state.debts : [],
  pays: Array.isArray(state?.pays) ? state.pays : [],
  nid: Number(state?.nid) || 1,
  ts: Number(state?.ts) || 0,
});

const validHost = (host) =>
  /^[A-Za-z0-9.-]{1,253}$/.test(String(host || ""));

const stateHash = (state, telegram) =>
  bytesToHex(
    sha256(
      utf8ToBytes(
        JSON.stringify(
          telegram ? { state: stateForSync(state), telegram } : stateForSync(state),
        ),
      ),
    ),
  );

export function buildSyncSnapshot(
  state,
  { createdAt = new Date().toISOString(), telegram = null } = {},
) {
  const clean = stateForSync(state);
  const hash = stateHash(clean, telegram);
  return {
    format: SYNC_FORMAT,
    version: SYNC_VERSION,
    snapshotId: hash.slice(0, 16),
    createdAt,
    hash,
    state: clean,
    ...(telegram ? { telegram } : {}),
  };
}

export function validateSyncSnapshot(snapshot) {
  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    snapshot.format !== SYNC_FORMAT ||
    snapshot.version !== SYNC_VERSION ||
    !snapshot.state ||
    typeof snapshot.state !== "object"
  )
    throw new Error("لقطة المزامنة غير صالحة.");
  const clean = stateForSync(snapshot.state);
  let telegram = null;
  if (snapshot.telegram !== undefined) {
    if (
      !snapshot.telegram ||
      snapshot.telegram.format !== PAIRING_FORMAT ||
      snapshot.telegram.version !== PAIRING_VERSION ||
      !snapshot.telegram.telegram ||
      typeof snapshot.telegram.telegram !== "object"
    )
      throw new Error("إعدادات اقتران الأجهزة غير صالحة.");
    telegram = snapshot.telegram;
  }
  const hash = stateHash(clean, telegram);
  if (String(snapshot.hash || "") !== hash)
    throw new Error("تحقق من سلامة لقطة المزامنة فشل.");
  return {
    ...snapshot,
    snapshotId: hash.slice(0, 16),
    hash,
    state: clean,
    ...(telegram ? { telegram } : {}),
  };
}

export function sealSyncSnapshot(snapshot, key, nonce) {
  const valid = validateSyncSnapshot(snapshot);
  if (!(key instanceof Uint8Array) || key.length !== 32)
    throw new Error("مفتاح المزامنة غير صالح.");
  if (!(nonce instanceof Uint8Array) || nonce.length !== 24)
    throw new Error("nonce المزامنة غير صالح.");
  const encrypted = xchacha20poly1305(key, nonce).encrypt(
    utf8ToBytes(JSON.stringify(valid)),
  );
  return {
    format: SYNC_TRANSPORT_FORMAT,
    version: SYNC_VERSION,
    snapshotId: valid.snapshotId,
    createdAt: valid.createdAt,
    hash: valid.hash,
    nonce: base64UrlEncode(nonce),
    data: base64UrlEncode(encrypted),
  };
}

export function openSyncSnapshot(envelope, key) {
  if (
    !envelope ||
    typeof envelope !== "object" ||
    envelope.format !== SYNC_TRANSPORT_FORMAT ||
    envelope.version !== SYNC_VERSION
  )
    throw new Error("حزمة المزامنة غير صالحة.");
  if (!(key instanceof Uint8Array) || key.length !== 32)
    throw new Error("مفتاح المزامنة غير صالح.");
  let plain;
  try {
    plain = xchacha20poly1305(
      key,
      base64UrlDecode(envelope.nonce),
    ).decrypt(base64UrlDecode(envelope.data));
  } catch (error) {
    throw new Error("تعذّر فك تشفير المزامنة. تحقق من رمز الاقتران.");
  }
  let snapshot;
  try {
    snapshot = JSON.parse(bytesToUtf8(plain));
  } catch (error) {
    throw new Error("محتوى المزامنة غير صالح.");
  }
  return validateSyncSnapshot(snapshot);
}

export function buildPairingString({ host, port, code, key }) {
  if (!(key instanceof Uint8Array) || key.length !== 32)
    throw new Error("مفتاح الاقتران غير صالح.");
  const payload = {
    v: 1,
    h: String(host || "").trim(),
    p: Number(port),
    c: String(code || "").trim(),
    k: base64UrlEncode(key),
  };
  if (!validHost(payload.h) || !/^\d{4,12}$/.test(payload.c))
    throw new Error("بيانات الاقتران غير صالحة.");
  if (!Number.isInteger(payload.p) || payload.p < 1 || payload.p > 65535)
    throw new Error("منفذ الاقتران غير صالح.");
  return base64UrlEncode(utf8ToBytes(JSON.stringify(payload)));
}

export function parsePairingString(value) {
  let payload;
  try {
    payload = JSON.parse(bytesToUtf8(base64UrlDecode(String(value || "").trim())));
  } catch (error) {
    throw new Error("رمز الاقتران غير صالح.");
  }
  if (!payload || payload.v !== 1)
    throw new Error("إصدار رمز الاقتران غير مدعوم.");
  const key = base64UrlDecode(payload.k);
  if (key.length !== 32) throw new Error("مفتاح الاقتران غير صالح.");
  if (!validHost(payload.h) || !/^\d{4,12}$/.test(String(payload.c || "")))
    throw new Error("رمز الاقتران غير مكتمل.");
  const port = Number(payload.p);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("منفذ الاقتران غير صالح.");
  return { host: String(payload.h), port, code: String(payload.c), key };
}

export { base64UrlDecode, base64UrlEncode };
