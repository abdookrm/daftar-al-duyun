const encoder = new TextEncoder();

export class TelegramLoginError extends Error {
  constructor(message, status = 401, code = "invalid_login") {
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

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export const normalizeTelegramLoginUser = (user) => {
  if (!user || typeof user !== "object" || Array.isArray(user))
    throw new TelegramLoginError("بيانات حساب تيليجرام غير صالحة.");
  const id = String(user.id ?? "").trim();
  if (!/^[1-9]\d{0,19}$/.test(id))
    throw new TelegramLoginError("معرّف حساب تيليجرام غير صالح.");
  return {
    id,
    firstName: String(user.first_name || "").slice(0, 128),
    lastName: String(user.last_name || "").slice(0, 128),
    username: String(user.username || "").slice(0, 64),
    photoUrl: String(user.photo_url || "").slice(0, 2048),
    languageCode: String(user.language_code || "").slice(0, 16),
    isPremium: Boolean(user.is_premium),
  };
};

export async function validateTelegramLogin(
  user,
  botToken,
  { maxAgeSeconds = 300, now = Date.now() } = {},
) {
  if (!String(botToken || "").trim())
    throw new TelegramLoginError("إعداد البوت غير مكتمل.", 500, "config");
  const account = normalizeTelegramLoginUser(user);
  const hash = String(user?.hash || "");
  const signature = hexToBytes(hash);
  if (!signature)
    throw new TelegramLoginError("توقيع تسجيل الدخول غير صالح.");

  const dataCheckString = Object.entries(user)
    .filter(([key, value]) => key !== "hash" && value != null && value !== "")
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secret = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(String(botToken)),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    signature,
    encoder.encode(dataCheckString),
  );
  if (!valid)
    throw new TelegramLoginError("توقيع تسجيل الدخول غير صالح.");

  const authDate = Number(user.auth_date);
  const nowSeconds = Math.floor(now / 1000);
  if (!Number.isFinite(authDate) || authDate <= 0)
    throw new TelegramLoginError("تاريخ تسجيل الدخول غير صالح.");
  if (nowSeconds - authDate > maxAgeSeconds)
    throw new TelegramLoginError(
      "انتهت صلاحية تسجيل الدخول. أعد المحاولة.",
      401,
      "expired",
    );
  if (authDate - nowSeconds > 300)
    throw new TelegramLoginError("تاريخ تسجيل الدخول غير صالح.");

  return { ...account, authDate };
}

export const allowedLoginReturn = (env, raw) => {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (value === "daftaralduyun://auth/telegram") return value;
  let candidate;
  let configured;
  try {
    candidate = new URL(value);
    configured = new URL(
      String(env.APP_ORIGIN || "https://daftar-telegram-worker.abdookrm.workers.dev"),
    );
  } catch (error) {
    return "";
  }
  if (candidate.origin !== configured.origin) return "";
  if (!/^https?:$/.test(candidate.protocol)) return "";
  return candidate.toString();
};

export const appendLoginParams = (returnTo, { code, state }) => {
  const target = new URL(returnTo);
  target.searchParams.set("tg_login_code", String(code || ""));
  target.searchParams.set("tg_login_state", String(state || ""));
  return target.toString();
};

export const loginPageHtml = ({
  botUsername,
  state,
  returnTo,
  error = "",
}) => {
  const bot = String(botUsername || "").replace(/^@+/, "");
  const safeState = escapeHtml(state);
  const safeError = escapeHtml(error);
  const payload = JSON.stringify({ state: String(state || "") });
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>تسجيل الدخول بحساب تيليجرام</title>
<style>
body{font-family:system-ui,-apple-system,Segoe UI,Tahoma,sans-serif;background:#f4f7f5;color:#10251a;margin:0;display:grid;min-height:100vh;place-items:center}
main{width:min(420px,92vw);background:#fff;border:1px solid #d8e4dc;border-radius:18px;padding:24px;box-shadow:0 18px 60px rgba(16,37,26,.12);text-align:center}
h1{font-size:20px;margin:0 0 8px}p{color:#52665b;line-height:1.7;margin:0 0 18px}
#status{min-height:24px;color:#b42318;font-size:13px;margin-top:14px}
small{display:block;color:#7b8c82;margin-top:18px;line-height:1.6}
</style>
</head>
<body>
<main>
<h1>تسجيل الدخول بحساب تيليجرام</h1>
<p>سجّل الدخول لربط حسابك في دفتر الديون. لا نطلب كلمة مرور، ولا يصل إلينا رمز الدخول.</p>
<div id="telegram-login"></div>
<div id="status">${safeError}</div>
<small>إذا لم يظهر الزر، تأكد من إعداد نطاق Login Widget في BotFather.</small>
</main>
<script async src="https://telegram.org/js/telegram-widget.js?22"
  data-telegram-login="${escapeHtml(bot)}"
  data-size="large"
  data-userpic="true"
  data-request-access="write"
  data-onauth="onTelegramAuth(user)"></script>
<script>
const loginState = ${payload};
function onTelegramAuth(user) {
  const status = document.getElementById("status");
  status.textContent = "جارٍ التحقق…";
  fetch("/api/auth/telegram", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ user, state: loginState.state })
  })
    .then(async (response) => {
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || !data.ok) throw new Error(data?.error || "تعذّر تسجيل الدخول.");
      if (!data.redirect) throw new Error("تعذّر إكمال تسجيل الدخول.");
      window.location.href = data.redirect;
    })
    .catch((error) => {
      status.textContent = error.message || "تعذّر تسجيل الدخول.";
    });
}
</script>
</body>
</html>`;
};
