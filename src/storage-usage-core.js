/** Auto snapshots kept on the device; older ones are the safe thing to drop. */
export const KEEP_AUTO = 3;

const AUTO_FILE_RE = /^data-auto-\d{4}-\d{2}-\d{2}\.json$/;
const AUTO_KEY_RE = /:auto:\d{4}-\d{2}-\d{2}$/;

/**
 * One classifier for both stores: the native store names files
 * (`data-auto-2026-12-24.json`), the web store names keys
 * (`<ns>:data:auto:2026-12-24`). Anything unrecognised is reported as `other`
 * and never disposed of automatically.
 */
export const storageKind = (name) => {
  const value = String(name || "");
  if (!value) return "other";
  if (AUTO_FILE_RE.test(value) || AUTO_KEY_RE.test(value)) return "auto";
  if (/corrupt/.test(value)) return "corrupt";
  if (/\.tmp$/.test(value)) return "temp";
  if (/data\.json$|:data$/.test(value)) return "primary";
  if (/data\.json\.bak$|:backup$/.test(value)) return "backup";
  return "other";
};

export const summarizeStorage = (entries = []) => {
  const byKind = {};
  let total = 0;
  for (const entry of entries) {
    const kind = storageKind(entry?.name);
    const bytes = Number(entry?.bytes) || 0;
    byKind[kind] = (byKind[kind] || 0) + bytes;
    total += bytes;
  }
  return { total, byKind, count: entries.length };
};

/** Corrupt copies, half-written temp files, and every auto snapshot past the newest `keep`. */
export const disposableEntries = (entries = [], keep = KEEP_AUTO) => {
  const autos = entries
    .filter((entry) => storageKind(entry?.name) === "auto")
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .reverse();
  const expired = new Set(autos.slice(Math.max(0, keep)).map((e) => e.name));
  return entries.filter((entry) => {
    const kind = storageKind(entry?.name);
    if (kind === "corrupt" || kind === "temp") return true;
    return kind === "auto" && expired.has(entry.name);
  });
};

export const formatBytes = (bytes) => {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return `${Math.round(value)} بايت`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} ك.ب`;
  return `${(value / (1024 * 1024)).toFixed(2)} م.ب`;
};
