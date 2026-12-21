import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { bytesToUtf8, utf8ToBytes } from "@noble/ciphers/utils.js";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { gunzipSync, gzipSync } from "fflate";
import { base64UrlDecode, base64UrlEncode } from "./sync-core.js";

export const BACKUP_FORMAT = "daftar-al-duyun-backup";
export const BACKUP_STATE_FORMAT = "daftar-al-duyun-backup-state";
export const BACKUP_VERSION = 1;
export const BACKUP_KDF_ITERATIONS = 210000;
export const BACKUP_MAX_KDF_ITERATIONS = 1000000;
const PIN_RE = /^\d{4,8}$/;

const validEnvelope = (value) =>
  Boolean(
    value &&
    typeof value === "object" &&
    value.format === BACKUP_FORMAT &&
    Number(value.version) === BACKUP_VERSION &&
    value.kdf === "pbkdf2-sha256" &&
    typeof value.salt === "string" &&
    typeof value.nonce === "string" &&
    typeof value.data === "string" &&
    (value.compression == null || value.compression === "gzip"),
  );

export const isEncryptedBackup = (value) => {
  if (typeof value === "string") {
    try {
      return validEnvelope(JSON.parse(value));
    } catch (error) {
      return false;
    }
  }
  return validEnvelope(value);
};

export const deriveBackupKey = async (
  pin,
  salt,
  iterations = BACKUP_KDF_ITERATIONS,
) => {
  if (!PIN_RE.test(String(pin || ""))) throw new Error("رمز PIN غير صالح.");
  const rounds = Math.min(
    BACKUP_MAX_KDF_ITERATIONS,
    Math.max(10000, Number(iterations) || BACKUP_KDF_ITERATIONS),
  );
  return pbkdf2Async(sha256, utf8ToBytes(String(pin)), salt, {
    c: rounds,
    dkLen: 32,
  });
};

export async function encryptBackupState(
  state,
  pin,
  {
    salt,
    nonce,
    iterations = BACKUP_KDF_ITERATIONS,
    createdAt = new Date().toISOString(),
    compress = false,
  } = {},
) {
  if (!(salt instanceof Uint8Array) || salt.length < 16)
    throw new Error("ملح النسخة الاحتياطية غير صالح.");
  if (!(nonce instanceof Uint8Array) || nonce.length !== 24)
    throw new Error("nonce النسخة الاحتياطية غير صالح.");
  const key = await deriveBackupKey(pin, salt, iterations);
  const plain = utf8ToBytes(
    JSON.stringify({
      format: BACKUP_STATE_FORMAT,
      version: BACKUP_VERSION,
      state,
    }),
  );
  const payload = compress ? gzipSync(plain) : plain;
  const encrypted = xchacha20poly1305(key, nonce).encrypt(payload);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    kdf: "pbkdf2-sha256",
    iterations: Math.min(
      BACKUP_MAX_KDF_ITERATIONS,
      Math.max(10000, Number(iterations) || BACKUP_KDF_ITERATIONS),
    ),
    ...(compress ? { compression: "gzip" } : null),
    salt: base64UrlEncode(salt),
    nonce: base64UrlEncode(nonce),
    data: base64UrlEncode(encrypted),
    createdAt,
  };
}

export async function decryptBackupState(payload, pin) {
  let envelope;
  try {
    envelope = typeof payload === "string" ? JSON.parse(payload) : payload;
  } catch (error) {
    throw new Error("ملف النسخة الاحتياطية غير صالح.");
  }
  if (!validEnvelope(envelope))
    throw new Error("ملف النسخة الاحتياطية ليس نسخة مشفرة صالحة.");
  if (!PIN_RE.test(String(pin || "")))
    throw new Error("أدخل رمز PIN المكوّن من 4 إلى 8 أرقام لفك تشفير النسخة.");
  const salt = base64UrlDecode(envelope.salt);
  const nonce = base64UrlDecode(envelope.nonce);
  if (salt.length < 16 || nonce.length !== 24)
    throw new Error("بيانات تشفير النسخة الاحتياطية غير صالحة.");
  const key = await deriveBackupKey(pin, salt, envelope.iterations);
  let decrypted;
  try {
    decrypted = xchacha20poly1305(key, nonce).decrypt(
      base64UrlDecode(envelope.data),
    );
  } catch (error) {
    throw new Error("رمز PIN غير صحيح أو النسخة الاحتياطية تالفة.");
  }
  let plain = decrypted;
  if (envelope.compression === "gzip") {
    try {
      plain = gunzipSync(decrypted);
    } catch (error) {
      throw new Error("تعذّر فك ضغط النسخة الاحتياطية.");
    }
  }
  let inner;
  try {
    inner = JSON.parse(bytesToUtf8(plain));
  } catch (error) {
    throw new Error("محتوى النسخة الاحتياطية غير صالح.");
  }
  if (
    !inner ||
    inner.format !== BACKUP_STATE_FORMAT ||
    Number(inner.version) !== BACKUP_VERSION ||
    !inner.state ||
    typeof inner.state !== "object"
  )
    throw new Error("محتوى النسخة الاحتياطية غير صالح.");
  return inner.state;
}
