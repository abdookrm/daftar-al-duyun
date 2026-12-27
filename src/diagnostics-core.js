// Pure helpers for the diagnostics log: redaction, entry shape, grouping and
// report rendering. No React Native imports so Node tests can exercise them.

export const DIAGNOSTICS_VERSION = 1;
export const TRACE_LIMIT = 25;
export const LOG_MAX_ENTRIES = 400;
export const LOG_MAX_CHARS = 262144;
export const REPORT_MAX_CHARS = 200000;
const MAX_DEPTH = 5;
const MAX_ITEMS = 20;
const MAX_STRING = 600;

const SECRET_KEY =
  /^(pin|password|pass|secret|token|access_?token|refresh_?token|device_?token|account_?token|api_?key|apikey|authorization|cookie|set_?cookie|session|session_?id|init_?data)$/i;

const REDACTIONS = [
  [/bot\d+:[A-Za-z0-9_-]+/g, "bot[redacted]"],
  [/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]"],
  [
    /\b((?:access|refresh|device|account|api|auth)?[_-]?token|client[_-]?secret|password|pin)\b(\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s"',}&]+)/gi,
    "$1$2[redacted]",
  ],
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]"],
  [/\b[A-Za-z0-9_-]{48,}\b/g, "[redacted]"],
];

export const redactText = (value, max = MAX_STRING) =>
  REDACTIONS.reduce(
    (text, [pattern, replacement]) => text.replace(pattern, replacement),
    String(value == null ? "" : value).replace(
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,
      "",
    ),
  ).slice(0, max);

const isSecretKey = (key) => SECRET_KEY.test(String(key || "").trim());

export const sanitizeDeep = (
  value,
  { depth = 0, seen = new WeakSet(), maxItems = MAX_ITEMS } = {},
) => {
  if (value == null) return undefined;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return redactText(value);
  if (typeof value !== "object") return undefined;
  if (value instanceof Date) return redactText(value.toISOString(), 40);
  if (value instanceof Error)
    return { name: value.name, message: redactText(value.message) };
  if (depth >= MAX_DEPTH) return "[depth]";
  if (seen.has(value)) return "[circular]";
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      const items = value
        .slice(0, maxItems)
        .map((item) =>
          sanitizeDeep(item, { depth: depth + 1, seen, maxItems }),
        );
      return items.filter((item) => item !== undefined);
    }
    return sanitizeObject(value, { depth, seen, maxItems });
  } finally {
    seen.delete(value);
  }
};

const sanitizeObject = (value, { depth, seen, maxItems }) => {
  const result = {};
  const keys = Object.keys(value).slice(0, maxItems * 2);
  for (const key of keys) {
    if (isSecretKey(key)) {
      result[key] = "[redacted]";
      continue;
    }
    const next = sanitizeDeep(value[key], { depth: depth + 1, seen, maxItems });
    if (next !== undefined) result[key] = next;
  }
  return result;
};

const stackHead = (stack, frames = 12) =>
  String(stack || "")
    .split("\n")
    .slice(0, frames + 1)
    .join("\n")
    .trim();

export const describeError = (error) => {
  if (error == null) return { msg: "Unknown error" };
  if (typeof error === "string")
    return { msg: redactText(error, 4000), name: "String" };
  if (typeof error !== "object")
    return { msg: redactText(String(error), 4000), name: typeof error };
  const details = sanitizeDeep(error.syncDetails || error.details || null);
  const described = {
    name: redactText(error.name || "Error", 60),
    msg: redactText(error.message || String(error), 4000),
  };
  if (error.code != null) described.code = redactText(error.code, 60);
  if (error.syncPhase) described.phase = redactText(error.syncPhase, 40);
  if (error.httpStatus != null) described.http = Number(error.httpStatus) || 0;
  if (error.errorSummary)
    described.summary = redactText(error.errorSummary, 300);
  if (error.requestId) described.requestId = redactText(error.requestId, 120);
  if (error.httpPath) described.api = redactText(error.httpPath, 120);
  if (details && Object.keys(details).length) described.details = details;
  const stack = stackHead(error.stack);
  if (stack) described.stack = redactText(stack, 4000);
  if (error.cause) described.cause = describeError(error.cause);
  return described;
};

export const createEntry = ({
  error = null,
  op = "",
  message = "",
  phase = "",
  level = "error",
  details = null,
  trace = [],
  extra = null,
  at = new Date(),
} = {}) => {
  const described = error ? describeError(error) : {};
  const entry = {
    v: DIAGNOSTICS_VERSION,
    t: (at instanceof Date ? at : new Date(at)).toISOString(),
    level: redactText(level, 20) || "error",
  };
  const operation = redactText(op || "", 120);
  if (operation) entry.op = operation;
  const step = redactText(phase || described.phase || "", 40);
  if (step) entry.phase = step;
  entry.msg = redactText(message || described.msg || "Unknown error", 4000);
  if (described.name && described.name !== "Error") entry.name = described.name;
  if (described.code) entry.code = described.code;
  if (described.http) entry.http = described.http;
  if (described.summary) entry.summary = described.summary;
  if (described.requestId) entry.requestId = described.requestId;
  if (described.api) entry.api = described.api;
  const merged = {
    ...(described.details || {}),
    ...(sanitizeDeep(details) || {}),
    ...(sanitizeDeep(extra) || {}),
  };
  if (Object.keys(merged).length) entry.details = merged;
  if (described.stack) entry.stack = described.stack;
  if (described.cause) entry.cause = described.cause;
  const atMs = (at instanceof Date ? at : new Date(at)).getTime();
  const steps = (Array.isArray(trace) ? trace : [])
    .slice(-TRACE_LIMIT)
    .map((item) => {
      const next = { step: redactText(item?.step || "", 60) };
      const itemMs = Number(item?.t);
      if (Number.isFinite(itemMs) && Number.isFinite(atMs))
        next.dt = Math.max(0, atMs - itemMs);
      const data = sanitizeDeep(item?.data);
      if (data && Object.keys(data).length) next.data = data;
      return next;
    })
    .filter((item) => item.step);
  if (steps.length) entry.trace = steps;
  return entry;
};

const safeStringify = (value) => {
  try {
    return JSON.stringify(value);
  } catch (error) {
    return JSON.stringify({ v: DIAGNOSTICS_VERSION, msg: "unserializable" });
  }
};

export const entryLine = (entry) => safeStringify(entry);

export const parseEntries = (text) => {
  const entries = [];
  for (const line of String(text || "").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object") entries.push(parsed);
    } catch (error) {
      entries.push({ v: 0, msg: redactText(trimmed, 2000), legacy: true });
    }
  }
  return entries;
};

// Rotation keeps whole JSON lines so the stored log always parses, and the
// newest environment record survives so a copied file stays self-describing.
export const rotateLog = (
  text,
  { maxEntries = LOG_MAX_ENTRIES, maxChars = LOG_MAX_CHARS } = {},
) => {
  const source = String(text || "")
    .split("\n")
    .filter((line) => line.trim());
  const envLine = source.filter((line) => line.includes('"kind":"env"')).pop();
  const envChars = envLine ? envLine.length + 1 : 0;
  const budget = Math.max(0, maxChars - envChars);
  const bodyCap = envLine ? Math.max(0, maxEntries - 1) : maxEntries;
  let body = source.filter((line) => !line.includes('"kind":"env"'));
  if (body.length > bodyCap) body = body.slice(-bodyCap);
  let joined = body.join("\n");
  while (joined.length > budget && body.length > 1) {
    body = body.slice(1);
    joined = body.join("\n");
  }
  // A single entry larger than the budget is kept: dropping it would erase the
  // only record of the failure.
  return [envLine, joined].filter(Boolean).join("\n");
};

// Older builds stored plain text separated by "---". Keep one readable record
// instead of exploding it into per-line garbage entries.
export const migrateStoredLog = (text, { at = new Date() } = {}) => {
  const value = String(text || "").trim();
  if (!value) return "";
  const lines = value.split("\n").filter((line) => line.trim());
  const looksJson = lines.some((line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) return false;
    try {
      const parsed = JSON.parse(trimmed);
      return Boolean(parsed) && typeof parsed === "object";
    } catch (error) {
      return false;
    }
  });
  if (looksJson)
    return lines.filter((line) => line.trim().startsWith("{")).join("\n");
  return entryLine({
    v: 0,
    kind: "legacy",
    level: "legacy",
    t: (at instanceof Date ? at : new Date(at)).toISOString(),
    msg: "legacy text log",
    details: { chars: value.length },
    legacy: redactText(value, 8000),
  });
};

export const countEntries = (text) =>
  String(text || "")
    .split("\n")
    .filter((line) => line.trim()).length;

export const signatureOf = (entry) =>
  [
    entry?.op || "",
    entry?.phase || "",
    entry?.name || "",
    entry?.code || "",
    entry?.http || "",
    String(entry?.msg || "").slice(0, 120),
  ].join("|");

const timeOf = (entry) => {
  const value = Date.parse(String(entry?.t || ""));
  return Number.isFinite(value) ? value : 0;
};

export const groupEntries = (entries, { limit = 40 } = {}) => {
  const groups = new Map();
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (entry?.kind === "env") continue;
    const signature = signatureOf(entry);
    const current = groups.get(signature);
    if (!current) {
      groups.set(signature, { signature, count: 1, first: entry, last: entry });
      continue;
    }
    current.count += 1;
    if (timeOf(entry) < timeOf(current.first)) current.first = entry;
    if (timeOf(entry) >= timeOf(current.last)) current.last = entry;
  }
  return [...groups.values()]
    .sort((left, right) => timeOf(right.last) - timeOf(left.last))
    .slice(0, limit);
};

const lineFor = (entry) => {
  const bits = [
    entry.t,
    `[${entry.level || "error"}]`,
    entry.op || "",
    entry.phase ? `· ${entry.phase}` : "",
    entry.msg || "",
  ].filter(Boolean);
  const facts = [];
  if (entry.http) facts.push(`http ${entry.http}`);
  if (entry.code) facts.push(`code ${entry.code}`);
  if (entry.summary && entry.summary !== entry.msg) facts.push(entry.summary);
  if (entry.requestId) facts.push(`request ${entry.requestId}`);
  if (entry.details)
    facts.push(
      Object.entries(entry.details)
        .map(([key, value]) => `${key}=${formatValue(value)}`)
        .join(" "),
    );
  return `${bits.join(" ")}${facts.length ? ` · ${facts.join(" · ")}` : ""}`;
};

const formatValue = (value) => {
  if (value == null) return "";
  if (typeof value === "object") return safeStringify(value);
  return String(value);
};

export const buildDiagnosticReport = ({
  text = "",
  environment = null,
  appVersion = "",
  platform = "",
  locale = "",
  device = "",
  now = new Date(),
  maxTimeline = 40,
} = {}) => {
  const entries = parseEntries(text);
  const errors = entries.filter((entry) => entry.kind !== "env");
  const stored = entries.filter((entry) => entry.kind === "env").pop();
  const env = {
    ...(sanitizeDeep(stored?.env) || {}),
    ...(sanitizeDeep(environment) || {}),
  };
  const header = [
    "Daftar al-Duyun diagnostics",
    `Generated: ${(now instanceof Date ? now : new Date(now)).toISOString()}`,
    `App: ${redactText(appVersion, 40) || env.appVersion || "unknown"}${
      env.buildId ? ` · build ${redactText(env.buildId, 40)}` : ""
    }${env.channel ? ` · ${redactText(env.channel, 12)}` : ""}`,
    `Platform: ${redactText(platform, 32) || env.platform || "unknown"}${
      env.osVersion ? ` ${redactText(env.osVersion, 24)}` : ""
    }${env.arch ? ` ${redactText(env.arch, 16)}` : ""}`,
    device || env.model
      ? `Device: ${redactText(device || env.model, 120)}`
      : "",
    `Locale: ${redactText(locale, 12) || env.locale || "unknown"}${
      env.dir ? ` · ${redactText(env.dir, 8)}` : ""
    }${env.fontScale ? ` · font ${env.fontScale}` : ""}${
      env.screen ? ` · ${redactText(env.screen, 24)}` : ""
    }`,
    Object.keys(env).length ? `Context: ${safeStringify(env)}` : "",
    `Entries: ${errors.length}`,
    "",
  ]
    .filter(Boolean)
    .join("\n");

  const groups = groupEntries(errors);
  const summary = groups.length
    ? [
        "Summary",
        ...groups.map((group, index) => {
          const sample = group.last || group.first;
          const span =
            group.count > 1
              ? `${group.first.t} → ${group.last.t}`
              : `${sample.t}`;
          return `${index + 1}. ${lineFor(sample)} ×${group.count} · ${span}`;
        }),
        "",
      ].join("\n")
    : "Summary\n(no errors recorded)\n";

  const timeline = errors
    .slice(-maxTimeline)
    .map((entry) => lineFor(entry))
    .join("\n");

  const report = [
    header,
    summary,
    timeline ? `Timeline (last ${Math.min(errors.length, maxTimeline)})` : "",
    timeline,
    "",
    "Raw JSONL",
    String(text || "").trim(),
  ]
    .filter((part) => String(part || "").trim())
    .join("\n");

  return report.length > REPORT_MAX_CHARS
    ? `${report.slice(0, REPORT_MAX_CHARS)}\n[truncated]`
    : report;
};
