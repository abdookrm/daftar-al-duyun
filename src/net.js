export const CONNECTION_TIMEOUT_MESSAGE =
  "انتهت مهلة الاتصال بالخادم. تحقق من الشبكة وأعد المحاولة.";

export const DEFAULT_TIMEOUT_MS = 15000;
export const LONG_TIMEOUT_MS = 120000;

const canAbort = () => typeof AbortController !== "undefined";

export const fetchWithTimeout = async (
  input,
  options = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
) => {
  if (!(timeoutMs > 0) || !canAbort() || options.signal)
    return fetch(input, options);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError")
      throw new Error(CONNECTION_TIMEOUT_MESSAGE);
    throw error;
  } finally {
    clearTimeout(timer);
  }
};
