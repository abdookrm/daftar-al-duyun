export const BACKGROUND_LOCK_GRACE_MS = 5 * 60 * 1000;

export const TELEGRAM_AUTO_SYNC_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const TELEGRAM_LINK_TTL_MS = 10 * 60 * 1000;

export const SYNC_DEFAULT_PORT = 47821;
export const SYNC_MAX_ENVELOPE_BYTES = 20 * 1024 * 1024;

export const AUTO_SYNC_DELAY_MS = 4000;

const parsedTime = (value) => {
  if (value === undefined || value === null || value === "") return 0;
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0)
    return numeric < 1e12 ? numeric * 1000 : numeric;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const canAutoSync = (lastSyncAt, now = Date.now()) => {
  const last = parsedTime(lastSyncAt);
  if (!last) return true;
  return now - last >= TELEGRAM_AUTO_SYNC_INTERVAL_MS;
};

export const autoSyncRemainingMs = (lastSyncAt, now = Date.now()) => {
  const last = parsedTime(lastSyncAt);
  if (!last) return 0;
  return Math.max(0, TELEGRAM_AUTO_SYNC_INTERVAL_MS - (now - last));
};

export const phoneDigits = (value) => String(value || "").replace(/\D/g, "");

export const phoneLinks = (phone) => {
  const digits = phoneDigits(phone);
  return {
    digits,
    whatsapp: `whatsapp://send?phone=${digits}`,
    whatsappWeb: `https://wa.me/${digits}`,
    telegram: `tg://resolve?phone=${digits}`,
    telegramWeb: `https://t.me/+${digits}`,
  };
};

export const validPhone = (value) => phoneDigits(value).length >= 6;
