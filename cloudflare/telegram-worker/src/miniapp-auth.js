const encoder = new TextEncoder();

export class MiniAppAuthError extends Error {
  constructor(message, status = 401, code = "unauthorized") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const hexToBytes = (value) => {
  const hex = String(value || "").toLowerCase();
  if (!/^[0-9a-f]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1)
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return bytes;
};

const hmacKey = (keyBytes) =>
  crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

export async function validateTelegramInitData(initData, botToken, {
  maxAgeSeconds = 86400,
  now = Date.now(),
} = {}) {
  if (!String(botToken || "").trim())
    throw new MiniAppAuthError("إعداد البوت غير مكتمل.", 500, "config");
  const raw = String(initData || "").trim();
  if (!raw)
    throw new MiniAppAuthError(
      "افتح اللوحة من داخل تيليجرام.",
      401,
      "missing_init_data",
    );

  let params;
  try {
    params = new URLSearchParams(raw);
  } catch (error) {
    throw new MiniAppAuthError("بيانات تيليجرام غير صالحة.", 401);
  }
  const hash = String(params.get("hash") || "");
  if (!hash) throw new MiniAppAuthError("بيانات تيليجرام غير موقعة.", 401);
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const signature = hexToBytes(hash);
  if (!signature)
    throw new MiniAppAuthError("توقيع تيليجرام غير صالح.", 401);

  const secret = await hmacKey(encoder.encode("WebAppData"));
  const secretBytes = await crypto.subtle.sign(
    "HMAC",
    secret,
    encoder.encode(botToken),
  );
  const verifier = await hmacKey(secretBytes);
  const valid = await crypto.subtle.verify(
    "HMAC",
    verifier,
    signature,
    encoder.encode(dataCheckString),
  );
  if (!valid)
    throw new MiniAppAuthError("توقيع تيليجرام غير صالح.", 401);

  const authDate = Number(params.get("auth_date"));
  const nowSeconds = Math.floor(now / 1000);
  if (!Number.isFinite(authDate) || authDate <= 0)
    throw new MiniAppAuthError("تاريخ جلسة تيليجرام غير صالح.", 401);
  if (nowSeconds - authDate > maxAgeSeconds)
    throw new MiniAppAuthError(
      "انتهت جلسة تيليجرام. أعد فتح اللوحة من البوت.",
      401,
      "expired",
    );
  if (authDate - nowSeconds > 300)
    throw new MiniAppAuthError("تاريخ جلسة تيليجرام غير صالح.", 401);

  let user;
  try {
    user = JSON.parse(params.get("user") || "null");
  } catch (error) {
    user = null;
  }
  if (!user || user.id == null)
    throw new MiniAppAuthError("حساب تيليجرام غير واضح.", 401);

  const chatRaw = params.get("chat");
  if (chatRaw) {
    try {
      const chat = JSON.parse(chatRaw);
      if (chat?.type && chat.type !== "private")
        throw new MiniAppAuthError(
          "تعمل اللوحة في المحادثة الخاصة فقط.",
          403,
          "private_only",
        );
      if (chat?.id != null && String(chat.id) !== String(user.id))
        throw new MiniAppAuthError(
          "بيانات المحادثة لا تطابق المستخدم.",
          403,
          "chat_mismatch",
        );
    } catch (error) {
      if (error instanceof MiniAppAuthError) throw error;
      throw new MiniAppAuthError("بيانات المحادثة غير صالحة.", 401);
    }
  }

  return {
    userId: String(user.id),
    user: {
      id: String(user.id),
      firstName: String(user.first_name || ""),
      lastName: String(user.last_name || ""),
      username: String(user.username || ""),
      languageCode: String(user.language_code || ""),
      isPremium: Boolean(user.is_premium),
    },
    authDate,
  };
}

export async function linkedDeviceForChat(env, chatId) {
  const id = String(chatId || "");
  const expired = (device) =>
    device.expiresAt && Number(device.expiresAt) < Date.now();
  const page = await env.KV.list({ prefix: `chat:${id}:`, limit: 10 });
  for (const key of page.keys) {
    const token = key.name.slice(`chat:${id}:`.length);
    if (!token) continue;
    const raw = await env.KV.get(`device:${token}`);
    if (!raw) continue;
    try {
      const device = JSON.parse(raw);
      if (String(device.chatId) !== id) continue;
      if (device.userId != null && String(device.userId) !== id) continue;
      if (expired(device)) {
        await env.KV.delete(`device:${token}`);
        await env.KV.delete(key.name);
        continue;
      }
      return { token, device };
    } catch (error) {}
  }

  const devices = await env.KV.list({ prefix: "device:", limit: 1000 });
  for (const key of devices.keys) {
    const raw = await env.KV.get(key.name);
    if (!raw) continue;
    try {
      const device = JSON.parse(raw);
      if (String(device.chatId) !== id) continue;
      if (device.userId != null && String(device.userId) !== id) continue;
      const token = key.name.slice("device:".length);
      if (expired(device)) {
        await env.KV.delete(key.name);
        await env.KV.delete(`chat:${id}:${token}`);
        continue;
      }
      return { token, device };
    } catch (error) {}
  }
  return null;
}
