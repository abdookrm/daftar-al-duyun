import {
  applyOps,
  buildDelta,
  diffStates,
  ensureRecordUuids,
} from "./delta-core.js";
import { detectConflicts, summarizeConflicts } from "./conflicts.js";
import { sanitizeStateForStorage } from "../secret-sanitize.js";

const clone = (value) =>
  value && typeof value === "object"
    ? JSON.parse(JSON.stringify(value))
    : value;

const list = (value) => (Array.isArray(value) ? value : []);

const maxRevision = (deltas, fallback = 0) =>
  list(deltas).reduce(
    (max, delta) => Math.max(max, Number(delta?.revision) || 0),
    Math.max(0, Number(fallback) || 0),
  );

const blockingConflict = (entry) =>
  entry?.severity === "money" ||
  entry?.severity === "delete" ||
  ["missing-contact", "missing-debt", "missing-record", "deleted-record"].includes(
    entry?.reason,
  );

const filterRemoteOps = (ops, conflicts) => {
  const byOp = new Map();
  for (const conflict of conflicts) {
    if (conflict?.remote?.opId)
      byOp.set(String(conflict.remote.opId), conflict);
  }
  const filtered = [];
  for (const op of list(ops)) {
    const conflict = byOp.get(String(op.opId));
    if (!conflict) {
      filtered.push(op);
      continue;
    }
    if (conflict.severity === "money" || conflict.severity === "delete")
      continue;
    if (op.type?.endsWith(".create") || op.type?.endsWith(".delete")) continue;
    const patch = { ...(op.patch || {}) };
    for (const field of conflict.fields || []) delete patch[field];
    if (Object.keys(patch).length) filtered.push({ ...op, patch });
  }
  return filtered;
};

export const createSyncEngine = ({
  ledgerId,
  deviceId,
  outbox,
  log,
  getState,
  setState,
  pin = async () => "",
  onMeta = () => {},
  baseRevision: initialBaseRevision = 0,
  initialConflicts = [],
  initialLastSyncAt = "",
  initialLastBackupAt = "",
  now = () => new Date().toISOString(),
} = {}) => {
  if (!ledgerId) throw new Error("ledgerId مطلوب.");
  if (!deviceId) throw new Error("deviceId مطلوب.");
  if (!outbox) throw new Error("outbox مطلوب.");
  if (!log) throw new Error("Dropbox log مطلوب.");

  let cursor = "";
  let lastRevision = Math.max(0, Number(outbox.lastRevision) || 0);
  let baseRevision = Math.max(0, Number(initialBaseRevision) || 0);
  let conflicts = list(initialConflicts);
  let lastSyncAt = String(initialLastSyncAt || "");
  let lastBackupAt = String(initialLastBackupAt || "");
  const seen = new Set();

  const adoptState = (value) => {
    const next = sanitizeStateForStorage(clone(value));
    if (!next || typeof next !== "object") return;
    next.settings = {
      ...(next.settings || {}),
      sync: {
        ...(next.settings?.sync || {}),
        ledgerId,
        deviceId,
      },
    };
    setState(next);
  };

  const heartbeat = () => {
    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(resolve, 15000);
    });
    return Promise.race([
      log
        .heartbeat({ lastBaseRevision: lastRevision, lastRevision })
        .catch(() => {}),
      timeout,
    ]).finally(() => clearTimeout(timer));
  };

  const persistMeta = () => {
    onMeta({
      ledgerId,
      deviceId,
      cursor,
      lastRevision,
      baseRevision,
      pending: outbox.count,
      overflow: Boolean(outbox.overflow),
      conflicts: summarizeConflicts(conflicts),
      conflictDetails: conflicts,
      lastSyncAt,
      lastBackupAt,
    });
  };

  const record = (before, after) => {
    const state = after || getState?.();
    if (!state) return [];
    ensureRecordUuids(before || state, { now: now() });
    ensureRecordUuids(state, { now: now() });
    const ops = diffStates(before || state, state, {
      baseRevision: lastRevision,
      at: now(),
    });
    if (ops.length) outbox.add(ops);
    persistMeta();
    return ops;
  };

  const pull = async () => {
    const payload = await log.pull({ cursor, seen });
    const bases = list(payload.bases)
      .filter((base) => base?.state && Number(base.revision) > 0)
      .sort((left, right) => Number(left.revision) - Number(right.revision));
    const newestBase = bases[bases.length - 1] || null;
    const local = getState?.();
    const hasLocalRecords = ["contacts", "debts", "pays"].some(
      (key) => Array.isArray(local?.[key]) && local[key].length > 0,
    );
    if (
      newestBase &&
      !hasLocalRecords &&
      Math.max(lastRevision, Number(outbox.lastRevision) || 0) <=
        Number(newestBase.revision)
    ) {
      adoptState(newestBase.state);
      baseRevision = Number(newestBase.revision) || 0;
      lastRevision = Math.max(lastRevision, baseRevision);
      outbox.setLastRevision(lastRevision);
    }
    const remoteDeltas = list(payload.deltas).filter(
      (delta) =>
        String(delta.deviceId) !== String(deviceId) &&
        Number(delta.revision) > baseRevision,
    );
    const pending = outbox.pending({
      limit: 5000,
      maxBytes: Number.MAX_SAFE_INTEGER,
    });
    const found = [];
    for (const delta of remoteDeltas) {
      const deltaConflicts = detectConflicts(pending, delta.ops);
      const ops = filterRemoteOps(delta.ops, deltaConflicts);
      if (ops.length) {
        const state = clone(getState());
        const result = applyOps(state, ops, {
          deviceId: delta.deviceId,
          now: now(),
        });
        if (result.conflicts.length)
          found.push(
            ...result.conflicts.map((entry) => ({
              ...entry,
              entityUuid: entry.op?.entityUuid || "",
              fields: [],
              local: null,
              remote: entry.op || null,
              severity: blockingConflict(entry) ? "delete" : "money",
              deltaDeviceId: delta.deviceId,
              deltaRevision: delta.revision,
            })),
          );
        setState(result.state);
      }
      if (deltaConflicts.length) found.push(...deltaConflicts);
    }
    const conflictKey = (entry) =>
      `${entry.entityUuid}:${entry.remote?.opId || ""}:${(entry.fields || [])
        .slice()
        .sort()
        .join(",")}`;
    const merged = new Map(
      conflicts.map((entry) => [conflictKey(entry), entry]),
    );
    for (const entry of found) merged.set(conflictKey(entry), entry);
    conflicts = [...merged.values()];
    cursor = String(payload.cursor || cursor || "");
    lastRevision = Math.max(
      lastRevision,
      maxRevision(payload.deltas, lastRevision),
    );
    outbox.setLastRevision(lastRevision);
    for (const delta of payload.deltas) {
      if (delta.path) seen.add(String(delta.path));
    }
    persistMeta();
    return {
      ...payload,
      conflicts: summarizeConflicts(conflicts),
      conflictDetails: conflicts,
    };
  };

  const push = async () => {
    const pending = outbox.pending({ limit: 200, maxBytes: 512 * 1024 });
    if (!pending.length) return null;
    const revision =
      Math.max(lastRevision, Number(outbox.lastRevision) || 0) + 1;
    const delta = buildDelta({
      ledgerId,
      deviceId,
      baseRevision: lastRevision,
      revision,
      ops: pending,
      at: now(),
    });
    const result = await log.pushDelta(delta);
    outbox.ack(pending.map((entry) => entry.opId));
    lastRevision = revision;
    outbox.setLastRevision(revision);
    persistMeta();
    return { ...result, revision, delta };
  };

  const sync = async ({ pin: pinOverride, onProgress } = {}) => {
    onProgress?.({ phase: "sync", value: 0.02 });
    const pulled = await pull({ pin: pinOverride });
    onProgress?.({ phase: "sync", value: 0.06 });
    const pushed = conflicts.some(blockingConflict) ? null : await push();
    onProgress?.({ phase: "sync", value: 0.08 });
    lastSyncAt = now();
    persistMeta();
    await heartbeat();
    return {
      pulled,
      pushed,
      conflicts: summarizeConflicts(conflicts),
      conflictDetails: conflicts,
    };
  };

  const backup = async ({ pin: pinOverride, onProgress } = {}) => {
    await sync({ pin: pinOverride, onProgress });
    if (conflicts.some(blockingConflict)) {
      const error = new Error(
        "توجد تعارضات مالية أو حذف لم تُحل. راجع التعارضات قبل إنشاء نسخة.",
      );
      error.code = "sync_conflicts";
      throw error;
    }
    if (outbox.hasPending())
      throw new Error("لا يمكن إنشاء نسخة سحابية قبل مزامنة كل التغييرات.");
    const revision = Math.max(1, lastRevision);
    let manifest = await log.readManifest().catch(() => null);
    if (manifest?.basePath && Number(manifest.revision) > revision) {
      const error = new Error(
        "هناك نسخة أحدث من جهاز آخر. زامن التغييرات قبل إنشاء نسخة.",
      );
      error.code = "backup_conflict";
      throw error;
    }
    if (
      manifest?.basePath &&
      Number(manifest.revision) === revision &&
      manifest.deviceId &&
      String(manifest.deviceId) !== String(deviceId)
    ) {
      const error = new Error(
        "جهاز آخر يملك نفس إصدار النسخة. اسحب التغييرات ثم أعد المحاولة.",
      );
      error.code = "backup_device_conflict";
      throw error;
    }
    onProgress?.({ phase: "base", value: 0.1 });
    const base = await log.pushBase(getState(), {
      revision,
      pin: pinOverride,
      onProgress: (progress) => {
        const ratio =
          Number(progress?.total) > 0
            ? Math.min(1, Number(progress.loaded) / Number(progress.total))
            : 0;
        onProgress?.({
          phase: "base",
          value: 0.1 + 0.7 * ratio,
          loaded: progress?.loaded,
          total: progress?.total,
        });
      },
    });
    onProgress?.({ phase: "manifest", value: 0.82 });
    let written = false;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        manifest = await log.writeManifest(
          {
            ...(manifest || {}),
            basePath: base.path,
            revision,
            latestRevision: revision,
            deviceId,
          },
          {
            expectedRev: manifest?.rev,
            onProgress: (progress) => {
              const ratio =
                Number(progress?.total) > 0
                  ? Math.min(
                      1,
                      Number(progress.loaded) / Number(progress.total),
                    )
                  : 0;
              onProgress?.({
                phase: "manifest",
                value: 0.82 + 0.1 * ratio,
                loaded: progress?.loaded,
                total: progress?.total,
              });
            },
          },
        );
        written = true;
        break;
      } catch (error) {
        if (error?.code !== "manifest_conflict") throw error;
        manifest = await log.readManifest().catch(() => null);
      }
    }
    if (!written) {
      const error = new Error(
        "تعذّر تثبيت النسخة الحالية بسبب تعديل متزامن. أعد المحاولة.",
      );
      error.code = "manifest_conflict";
      throw error;
    }
    baseRevision = revision;
    lastBackupAt = now();
    persistMeta();
    onProgress?.({ phase: "done", value: 1 });
    await heartbeat();
    return { ...base, manifest };
  };

  const restoreBase = async (path, { onProgress } = {}) => {
    onProgress?.({ phase: "download", value: 0.02 });
    const base = await log.readBase(path, {
      onProgress: (progress) => {
        const ratio =
          Number(progress?.total) > 0
            ? Math.min(1, Number(progress.loaded) / Number(progress.total))
            : 0;
        onProgress?.({
          phase: "download",
          value: 0.02 + 0.68 * ratio,
          loaded: progress?.loaded,
          total: progress?.total,
        });
      },
    });
    onProgress?.({ phase: "apply", value: 0.78 });
    adoptState(base.state);
    outbox.clear();
    baseRevision = Math.max(0, Number(base.revision) || 0);
    lastRevision = Math.max(lastRevision, baseRevision);
    outbox.setLastRevision(lastRevision);
    cursor = "";
    seen.clear();
    conflicts = [];
    persistMeta();
    onProgress?.({ phase: "done", value: 1 });
    return {
      path,
      revision: Number(base.revision) || 0,
      state: base.state,
    };
  };

  const reset = () => {
    outbox.clear();
    outbox.setLastRevision(0);
    lastRevision = 0;
    baseRevision = 0;
    cursor = "";
    seen.clear();
    conflicts = [];
    lastSyncAt = "";
    lastBackupAt = "";
    persistMeta();
  };

  const resolveConflict = async (conflict, choice = "local") => {
    if (!conflict) return { resolved: false };
    if (choice === "remote") {
      outbox.removeWhere(
        (entry) =>
          String(entry.entityUuid) === String(conflict.entityUuid) &&
          (String(entry.type || "").endsWith(".delete") ||
            (conflict.fields || []).some(
              (field) => entry.patch && field in entry.patch,
            )),
      );
      if (conflict.remote) {
        const state = clone(getState());
        const result = applyOps(state, [conflict.remote], {
          deviceId: conflict.remote.deviceId || "",
          now: now(),
        });
        setState(result.state);
      }
    }
    conflicts = conflicts.filter((entry) => entry !== conflict);
    persistMeta();
    return { resolved: true, choice };
  };

  const deleteBackup = (path, options = {}) =>
    log.deleteBackupSafe(path, options);

  const createLease = (path, options) => log.createLease(path, options);
  const releaseLease = (path) => log.releaseLease(path);

  return {
    ledgerId,
    deviceId,
    record,
    pull,
    push,
    sync,
    backup,
    restoreBase,
    reset,
    deleteBackup,
    resolveConflict,
    createLease,
    releaseLease,
    get cursor() {
      return cursor;
    },
    set cursor(value) {
      cursor = String(value || "");
      persistMeta();
    },
    get lastRevision() {
      return lastRevision;
    },
    get baseRevision() {
      return baseRevision;
    },
    get conflicts() {
      return summarizeConflicts(conflicts);
    },
    get pending() {
      return outbox.count;
    },
    status: () => ({
      ledgerId,
      deviceId,
      cursor,
      lastRevision,
      baseRevision,
      pending: outbox.count,
      overflow: Boolean(outbox.overflow),
      conflicts: summarizeConflicts(conflicts),
      conflictDetails: conflicts,
      lastSyncAt,
      lastBackupAt,
    }),
  };
};
