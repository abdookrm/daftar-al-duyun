export const ERROR_LOG_SEPARATOR = "\n---\n";
export const ERROR_LOG_MAX_ENTRIES = 200;
export const ERROR_LOG_MAX_CHARS = 200000;

const REDACTIONS = [
  [/bot\d+:[A-Za-z0-9_-]+/g, "bot[redacted]"],
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]"],
  [
    /((?:access|refresh|device|account)[_-]?token["'\s:=]+)[^\s"',}]+/gi,
    "$1[redacted]",
  ],
  [/((?:client[_-]?secret|password|pin)["'\s:=]+)[^\s"',}]+/gi, "$1[redacted]"],
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]"],
  [/\b[A-Za-z0-9_-]{48,}\b/g, "[redacted]"],
];

export const sanitizeErrorText = (value, max = 12000) =>
  REDACTIONS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    String(value == null ? "" : value).replace(
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,
      "",
    ),
  ).slice(0, Math.max(1, Number(max) || 12000));

export const formatErrorEntry = (error, context = "") => {
  const message = sanitizeErrorText(
    error?.message || error || "Unknown error",
    4000,
  );
  const stack = sanitizeErrorText(error?.stack || "", 12000);
  const label = sanitizeErrorText(context, 200);
  return [
    `[${new Date().toISOString()}] ${label ? `${label}: ` : ""}${message}`,
    stack,
  ]
    .filter(Boolean)
    .join("\n");
};

export const trimErrorLog = (value) => {
  const entries = String(value || "")
    .split(ERROR_LOG_SEPARATOR)
    .filter((entry) => entry.trim());
  let text = entries.slice(-ERROR_LOG_MAX_ENTRIES).join(ERROR_LOG_SEPARATOR);
  if (text.length > ERROR_LOG_MAX_CHARS)
    text = text.slice(text.length - ERROR_LOG_MAX_CHARS);
  return text;
};

export const countErrorLogEntries = (value) =>
  String(value || "")
    .split(ERROR_LOG_SEPARATOR)
    .filter((entry) => entry.trim()).length;

export const buildErrorLogReport = ({
  text = "",
  appVersion = "",
  platform = "",
  locale = "",
  device = "",
} = {}) => {
  const header = [
    "Daftar al-Duyun error log",
    `Generated: ${new Date().toISOString()}`,
    `App: ${sanitizeErrorText(appVersion, 40) || "unknown"}`,
    `Platform: ${sanitizeErrorText(platform, 32) || "unknown"}`,
    `Locale: ${sanitizeErrorText(locale, 12) || "unknown"}`,
    device ? `Device: ${sanitizeErrorText(device, 120)}` : "",
    `Entries: ${countErrorLogEntries(text)}`,
    "",
  ]
    .filter(Boolean)
    .join("\n");
  return `${header}${trimErrorLog(text) || "(no errors recorded)"}`;
};
