import * as Crypto from "expo-crypto";
import * as FileSystem from "expo-file-system/legacy";
import { decryptBackupState, encryptBackupState } from "../backup-crypto.js";
import { dropboxTransport } from "../dropbox.js";
import { ensureRecordUuids } from "./record-utils.js";
import {
  ensureSyncIdentity,
  getDeviceId,
  updateSyncSettings,
} from "./identity.js";
import {
  FULL_SYNC_BACKUPS_DIR,
  FULL_SYNC_MAX_BYTES,
  FULL_SYNC_STATE_NAME,
  backupFileName,
  buildFullSyncPayload,
  decideSyncAction,
  fullSyncTimestamp,
  mergeLocalSettings,
  stateHash,
  stateLossReport,
  stateTimestamp,
  validateFullSyncPayload,
} from "./full-sync-core.js";

const ROOT = "/Apps/Daftar";
const BASE_FORMAT = "daftar-al-duyun-base";

const join = (...parts) =>
  `/${parts
    .flatMap((part) => String(part || "").split("/"))
    .filter(Boolean)
    .join("/")}`;

const isFile = (entry) => entry?.[".tag"] === "file";
const isFolder = (entry) => entry?.[".tag"] === "folder";

const listAll = async (transport, path) => {
  try {
    let page = await transport.list(path, { recursive: false });
    const entries = [...(Array.isArray(page?.entries) ? page.entries : [])];
    while (page?.has_more && page?.cursor) {
      page = await transport.listContinue(page.cursor);
      entries.push(...(Array.isArray(page?.entries) ? page.entries : []));
    }
    return entries;
  } catch (error) {
    if (/not_found|not found|404/i.test(String(error?.message || error)))
      return [];
    throw error;
  }
};

const modifiedAt = (entry) =>
  Date.parse(String(entry?.server_modified || entry?.client_modified || "")) ||
  0;

const isConflict = (error) =>
  /conflict|already_exists|path\/conflict|409/i.test(
    String(error?.message || error?.error_summary || error || ""),
  );

const isNotFound = (error) =>
  /not_found|not found|404/i.test(
    String(error?.message || error?.error_summary || error || ""),
  );

// Attach the failing step and the numbers the report needs, so a log entry
// alone can identify the cause without reproducing with a debugger.
const transportDetails = (error) => {
  const details = {};
  if (Number(error?.httpStatus)) details.http = Number(error.httpStatus);
  if (error?.errorSummary) details.summary = String(error.errorSummary);
  if (error?.requestId) details.requestId = String(error.requestId);
  if (error?.httpPath) details.call = String(error.httpPath);
  // Dropbox answers argument errors with a plain-text body, so keep a short
  // excerpt; without it the report only says "HTTP 400".
  if (error?.bodyPreview)
    details.body = String(error.bodyPreview).replace(/\s+/g, " ").slice(0, 200);
  return details;
};

const tagSyncError = (error, phase, details) => {
  if (!error || typeof error !== "object") return error;
  if (!error.syncPhase) error.syncPhase = phase;
  let extra = {};
  try {
    extra = typeof details === "function" ? details() : details || {};
  } catch (failure) {
    extra = {};
  }
  error.syncDetails = {
    ...transportDetails(error),
    ...(error.syncDetails || {}),
    ...extra,
  };
  return error;
};

const runPhase = async (phase, details, task) => {
  try {
    return await task();
  } catch (error) {
    throw tagSyncError(error, phase, details);
  }
};

const syncError = (message, phase, details) => {
  const error = new Error(message);
  return tagSyncError(error, phase, details);
};

const discoverLegacyLedger = async (transport, currentLedgerId) => {
  const ledgersRoot = join(ROOT, "ledgers");
  const currentRoot = join(ledgersRoot, currentLedgerId);
  const [currentBases, currentDeltas] = await Promise.all([
    listAll(transport, join(currentRoot, "bases")),
    listAll(transport, join(currentRoot, "deltas")),
  ]);
  if (currentBases.some(isFile) || currentDeltas.some(isFile)) return null;
  const folders = (await listAll(transport, ledgersRoot)).filter(isFolder);
  let best = null;
  for (const folder of folders) {
    const path = String(folder.path_display || folder.path_lower || "");
    const ledgerId = path.split("/").filter(Boolean).pop() || "";
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(ledgerId)) continue;
    const [bases, deltas, entries] = await Promise.all([
      listAll(transport, join(path, "bases")),
      listAll(transport, join(path, "deltas")),
      listAll(transport, path),
    ]);
    const stateFile = entries.find(
      (entry) =>
        isFile(entry) && String(entry.name || "") === FULL_SYNC_STATE_NAME,
    );
    const files = [
      ...bases.filter(isFile),
      ...deltas.filter(isFile),
      ...(stateFile ? [stateFile] : []),
    ];
    if (!files.length) continue;
    const newest = files.reduce(
      (value, entry) => Math.max(value, modifiedAt(entry)),
      0,
    );
    if (!best || newest > best.newest) best = { ledgerId, newest };
  }
  return best?.ledgerId || null;
};

export const createDropboxFullSync = async ({
  state,
  setState,
  getState,
  onStatus = () => {},
  onTrace = null,
  pin = "",
} = {}) => {
  const deviceId = await getDeviceId();
  const identity = ensureSyncIdentity(state, deviceId);
  if (!identity) throw new Error("الحالة المحلية غير جاهزة للمزامنة.");
  if (state) {
    ensureRecordUuids(state);
    setState?.(state);
  }
  let ledgerId = identity.ledgerId;
  let currentPin = String(pin || "");

  const ledgerRoot = () => join(ROOT, "ledgers", ledgerId);
  const statePath = () => join(ledgerRoot(), FULL_SYNC_STATE_NAME);
  const backupsRoot = () => join(ledgerRoot(), FULL_SYNC_BACKUPS_DIR);
  const basesRoot = () => join(ledgerRoot(), "bases");

  const setPin = (value) => {
    currentPin = String(value || "");
  };

  const seal = async (value) => {
    if (!/^\d{4,8}$/.test(currentPin))
      throw syncError("أدخل رمز PIN مرة واحدة لتشفير المزامنة.", "encrypt", {
        reason: "missing_pin",
        ledgerId,
      });
    const envelope = await encryptBackupState(value, currentPin, {
      salt: Crypto.getRandomBytes(16),
      nonce: Crypto.getRandomBytes(24),
      compress: true,
    });
    const text = JSON.stringify(envelope);
    if (text.length > FULL_SYNC_MAX_BYTES)
      throw syncError(
        "حجم بيانات المزامنة أكبر من الحد المسموح (8 ميجابايت).",
        "encrypt",
        { reason: "too_large", bytes: text.length },
      );
    return text;
  };

  const open = async (text) => {
    if (!/^\d{4,8}$/.test(currentPin))
      throw syncError("أدخل رمز PIN مرة واحدة لفك تشفير المزامنة.", "decrypt", {
        reason: "missing_pin",
        bytes: text.length,
      });
    return decryptBackupState(text, currentPin).catch((error) => {
      throw tagSyncError(error, "decrypt", {
        reason: "decrypt_failed",
        bytes: text.length,
        ledgerId,
      });
    });
  };

  const ensureFolder = async (path) => {
    const parts = String(path || "")
      .split("/")
      .filter(Boolean);
    let current = "";
    for (const part of parts) {
      current += `/${part}`;
      await dropboxTransport.createFolder?.(current).catch(() => null);
    }
  };

  const readMeta = async () => {
    const meta = await dropboxTransport
      .getMetadata(statePath())
      .catch((error) => {
        if (/not_found|not found|404/i.test(String(error?.message || error)))
          return null;
        throw error;
      });
    if (!meta) return null;
    if (Number(meta.size || 0) > FULL_SYNC_MAX_BYTES)
      throw new Error("حجم بيانات المزامنة أكبر من الحد المسموح (8 ميجابايت).");
    return meta;
  };

  const readCurrent = async ({ meta = null, onProgress } = {}) =>
    runPhase(
      "download",
      () => ({ rev: meta?.rev || "", bytes: meta?.size || 0 }),
      () => readCurrentFile({ meta, onProgress }),
    );

  const readCurrentFile = async ({ meta = null, onProgress } = {}) => {
    const currentMeta = meta || (await readMeta());
    if (!currentMeta) return null;
    onProgress?.({ phase: "download", value: 0.1 });
    const text = await timed(
      "download",
      { bytes: Number(currentMeta.size) || 0, rev: currentMeta.rev || "" },
      () =>
        dropboxTransport.download(statePath(), {
          size: currentMeta.size,
          onProgress,
        }),
    );
    traced("download.received", { bytes: text.length });
    if (text.length > FULL_SYNC_MAX_BYTES)
      throw new Error("حجم بيانات المزامنة أكبر من الحد المسموح (8 ميجابايت).");
    onProgress?.({ phase: "decrypt", value: 0.9 });
    const decrypted = await timed(
      "decrypt",
      { bytes: text.length, hasPin: /^\d{4,8}$/.test(currentPin) },
      () => open(text),
    );
    const payload = await runPhase(
      "validate",
      { bytes: text.length, rev: currentMeta.rev || "" },
      () =>
        timed("validate", { ledgerId }, () =>
          validateFullSyncPayload(decrypted, { ledgerId }),
        ),
    );
    traced("remote.ready", {
      revision: Number(payload.revision) || 0,
      updatedAt: payload.updatedAt || "",
      hash: String(payload.hash || "").slice(0, 12),
    });
    return { payload, meta: currentMeta };
  };

  const writeCurrent = async (payload, { remote = null, onProgress } = {}) => {
    await runPhase("upload", { step: "mkdir" }, () =>
      ensureFolder(ledgerRoot()),
    );
    const text = await seal(payload);
    return runPhase(
      "upload",
      {
        step: "write",
        mode: remote ? "update" : "add",
        bytes: text.length,
        rev: remote?.meta?.rev || "",
      },
      () =>
        dropboxTransport.upload(statePath(), text, {
          mode: remote ? "update" : "add",
          rev: remote?.meta?.rev,
          onProgress,
        }),
    );
  };

  const remoteMetaPatch = (meta) => ({
    lastRemoteRev: String(meta?.rev || ""),
    lastRemoteServerModified: String(meta?.server_modified || ""),
  });

  const markSynced = (payload, { meta = null, ...extra } = {}) => {
    const current = getState?.();
    if (!current) return;
    updateSyncSettings(current, {
      ledgerId,
      deviceId,
      lastSyncAt: new Date().toISOString(),
      lastRemoteRevision: Number(payload?.revision) || 0,
      lastRemoteUpdatedAt: String(payload?.updatedAt || ""),
      lastStateHash: String(payload?.hash || ""),
      ...remoteMetaPatch(meta),
      ...extra,
    });
    setState?.(current);
  };

  /**
   * Adopting replaces the whole ledger, so records that exist only here would
   * vanish. Keep them as a Dropbox backup (restorable from the UI) and report
   * what was kept, so nothing disappears silently.
   */
  const preserveLocal = async (local, remoteState, revision) => {
    const report = stateLossReport(local, remoteState);
    if (!report.total) return null;
    const at = Date.now();
    const name = backupFileName({
      deviceId,
      at,
      nonce: Crypto.randomUUID?.() || String(at),
    });
    try {
      const payload = buildFullSyncPayload({
        state: local,
        ledgerId,
        deviceId,
        revision: Number(revision) || 0,
        updatedAt: new Date(at).toISOString(),
      });
      await ensureFolder(backupsRoot());
      const uploaded = await dropboxTransport.upload(
        join(backupsRoot(), name),
        await seal(payload),
        { mode: "add" },
      );
      traced("conflict.preserved", { ...report, target: "dropbox" });
      return {
        ...report,
        name,
        path: uploaded?.path_lower || join(backupsRoot(), name),
        saved: "dropbox",
      };
    } catch (error) {
      traced("conflict.preserve.failed", {
        message: String(error?.message || error),
      });
      const uri = `${FileSystem.documentDirectory || ""}${name}.json`;
      try {
        await FileSystem.writeAsStringAsync(
          uri,
          JSON.stringify({
            at: new Date(at).toISOString(),
            report,
            state: local,
          }),
        );
        return { ...report, name, uri, saved: "local" };
      } catch (writeError) {
        return { ...report, name, saved: "none" };
      }
    }
  };

  const adoptState = async (
    remoteState,
    payload = {},
    { synced = true, meta = null } = {},
  ) => {
    const local = getState?.();
    if (!local) return null;
    if (
      !remoteState ||
      typeof remoteState !== "object" ||
      !Array.isArray(remoteState.contacts) ||
      !Array.isArray(remoteState.debts) ||
      !Array.isArray(remoteState.pays)
    )
      throw new Error("حالة المزامنة غير صالحة.");
    const next = mergeLocalSettings(local, remoteState);
    const missingUuids = [next.contacts, next.debts, next.pays].some(
      (rows) =>
        Array.isArray(rows) &&
        rows.some((row) => row && !String(row.u || "").trim()),
    );
    ensureRecordUuids(next);
    const conflict = await preserveLocal(next, remoteState, payload.revision);
    if (missingUuids) next.ts = Math.max(Number(next.ts) || 0, Date.now());
    updateSyncSettings(next, {
      ledgerId,
      deviceId,
      ...(synced ? { lastSyncAt: new Date().toISOString() } : null),
      lastRemoteRevision: Number(payload.revision) || 0,
      lastRemoteUpdatedAt: String(payload.updatedAt || ""),
      lastStateHash: String(payload.hash || ""),
      ...remoteMetaPatch(meta),
    });
    setState?.(next);
    return { state: next, conflict };
  };

  const findLegacyBase = async () => {
    const roots = [basesRoot(), join(ROOT, "bases"), "/bases"];
    const lists = await Promise.all(
      roots.map((root) => listAll(dropboxTransport, root)),
    );
    const seen = new Set();
    const entries = lists.flat().filter((entry) => {
      if (!isFile(entry)) return false;
      const key = String(entry.path_lower || entry.path_display || "");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const candidates = entries
      .filter((entry) => /\.json\.enc$/i.test(String(entry.name || "")))
      .sort((left, right) => modifiedAt(right) - modifiedAt(left));
    let pinError = null;
    let invalid = false;
    for (const entry of candidates) {
      const path = String(entry.path_lower || entry.path_display || "");
      if (!path) continue;
      try {
        const value = await open(await dropboxTransport.download(path));
        if (value?.format !== BASE_FORMAT) continue;
        if (
          !value.state ||
          typeof value.state !== "object" ||
          !Array.isArray(value.state.contacts) ||
          !Array.isArray(value.state.debts) ||
          !Array.isArray(value.state.pays)
        ) {
          invalid = true;
          continue;
        }
        return {
          state: value.state,
          payload: value,
          path,
          updatedAt:
            Date.parse(String(value.createdAt || "")) ||
            stateTimestamp(value.state) ||
            modifiedAt(entry),
        };
      } catch (error) {
        const message = String(error?.message || error);
        if (/not_found|not found|404/i.test(message)) continue;
        if (
          /fetch failed|network|ECONN|ETIMEDOUT|timed out|Dropbox HTTP|HTTP (?:429|5\d\d)|stream/i.test(
            message,
          )
        )
          throw error;
        if (/PIN غير صحيح|رمز PIN/i.test(message)) pinError = error;
        else invalid = true;
      }
    }
    if (pinError) throw pinError;
    if (candidates.length && invalid)
      throw new Error(
        "تعذّر قراءة نسخة المزامنة القديمة من Dropbox. احذف الملفات التالفة أو تحقق من رمز PIN.",
      );
    return null;
  };

  const adoptLegacy = async (legacy) => {
    const { state: next, conflict } = await adoptState(
      legacy.state,
      {
        revision: 0,
        updatedAt: new Date(legacy.updatedAt || Date.now()).toISOString(),
        hash: "",
      },
      { synced: false },
    );
    if (next) {
      // Keep the local clock at least as new as the legacy base so the next
      // sync writes state.enc instead of adopting the same base again.
      next.ts = Math.max(
        Number(next.ts) || 0,
        Number(legacy.updatedAt) || 0,
        stateTimestamp(legacy.state),
      );
      setState?.(next);
    }
    return {
      adopted: true,
      pushed: false,
      migrated: true,
      state: next,
      conflict,
    };
  };

  const uploadLocal = async ({
    remote = null,
    onProgress,
    attempt = 0,
  } = {}) => {
    const current = getState?.();
    if (!current) throw new Error("الحالة المحلية غير جاهزة للمزامنة.");
    ensureRecordUuids(current);
    onProgress?.({ phase: "encrypt", value: 0.15 });
    const revision =
      (Number(
        remote?.payload?.revision ?? current.settings?.sync?.lastRemoteRevision,
      ) || 0) + 1;
    const payload = buildFullSyncPayload({
      state: current,
      ledgerId,
      deviceId,
      revision,
      updatedAt: new Date().toISOString(),
    });
    traced("upload.prepare", {
      revision,
      mode: remote ? "update" : "add",
      contacts: Array.isArray(current.contacts) ? current.contacts.length : 0,
      debts: Array.isArray(current.debts) ? current.debts.length : 0,
      pays: Array.isArray(current.pays) ? current.pays.length : 0,
    });
    try {
      const meta = await writeCurrent(payload, { remote, onProgress }).catch(
        (error) => {
          throw tagSyncError(error, "upload", {
            revision,
            ledgerId,
            deviceId,
            attempt,
            localTs: stateTimestamp(current),
          });
        },
      );
      markSynced(payload, {
        meta,
        lastBackupAt: current.settings?.sync?.lastBackupAt,
      });
      return { adopted: false, pushed: true, revision, meta };
    } catch (error) {
      if (!isConflict(error) || attempt >= 1) throw error;
      const latest = await readCurrent().catch((readError) => {
        if (
          /not_found|not found|404/i.test(
            String(readError?.message || readError),
          )
        )
          return null;
        throw readError;
      });
      if (!latest) return uploadLocal({ remote: null, onProgress, attempt: 1 });
      const localAt = stateTimestamp(getState?.());
      const remoteAt =
        stateTimestamp(latest.payload.state) ||
        fullSyncTimestamp(latest.payload);
      if (remoteAt > localAt) {
        const { state: next, conflict } = await adoptState(
          latest.payload.state,
          latest.payload,
          { meta: latest.meta },
        );
        return {
          adopted: true,
          pushed: false,
          state: next,
          revision: latest.payload.revision,
          conflict,
        };
      }
      return uploadLocal({ remote: latest, onProgress, attempt: 1 });
    }
  };

  const syncContext = () => {
    const sync = getState?.()?.settings?.sync || {};
    return {
      ledgerId,
      deviceId,
      hasPin: /^\d{4,8}$/.test(currentPin),
      lastRemoteRev: String(sync.lastRemoteRev || ""),
      localTs: stateTimestamp(getState?.()),
    };
  };

  const traced = (step, data = null) => {
    try {
      onTrace?.(step, data);
    } catch (error) {}
  };

  const timed = async (step, data, task) => {
    const startedAt = Date.now();
    traced(`${step}.start`, typeof data === "function" ? data() : data);
    try {
      const result = await task();
      traced(`${step}.done`, { ms: Date.now() - startedAt });
      return result;
    } catch (error) {
      traced(`${step}.fail`, { ms: Date.now() - startedAt });
      throw error;
    }
  };

  const syncOnce = async (onProgress) => {
    const current = getState?.();
    if (!current) throw new Error("الحالة المحلية غير جاهزة للمزامنة.");
    ensureRecordUuids(current);
    traced("sync.begin", {
      ...syncContext(),
      revision: Number(current.settings?.sync?.lastRemoteRevision) || 0,
      localHash: stateHash(current).slice(0, 12),
    });

    const progress = (phase) => (value) =>
      onProgress?.(value?.phase ? value : { phase, ...value });

    let meta = await runPhase("meta", () => ({ ledgerId }), readMeta).catch(
      (error) => {
        if (isNotFound(error)) return null;
        throw error;
      },
    );
    let remote = null;

    if (meta) {
      const sync = current.settings?.sync || {};
      const remoteRev = String(meta.rev || "");
      const remoteModified = String(meta.server_modified || "");
      const sameRev = Boolean(
        sync.lastRemoteRev &&
        remoteRev &&
        String(sync.lastRemoteRev) === remoteRev,
      );
      const sameModified = Boolean(
        sync.lastRemoteServerModified &&
        remoteModified &&
        String(sync.lastRemoteServerModified) === remoteModified,
      );
      if (sameRev || (!remoteRev && sameModified)) {
        const localHash = stateHash(current);
        if (localHash === String(sync.lastStateHash || "")) {
          markSynced(
            {
              revision: sync.lastRemoteRevision,
              updatedAt: sync.lastRemoteUpdatedAt,
              hash: sync.lastStateHash,
            },
            { meta },
          );
          return {
            adopted: false,
            pushed: false,
            unchanged: true,
            revision: Number(sync.lastRemoteRevision) || 0,
          };
        }
        return uploadLocal({
          remote: { meta },
          onProgress: progress("upload"),
        });
      }
      remote = await readCurrent({
        meta,
        onProgress: progress("download"),
      }).catch((error) => {
        if (/not_found|not found|404/i.test(String(error?.message || error)))
          return null;
        throw error;
      });
    }

    if (!remote) {
      const discovered = await discoverLegacyLedger(
        dropboxTransport,
        ledgerId,
      ).catch((error) => {
        if (/not_found|not found|404/i.test(String(error?.message || error)))
          return null;
        throw error;
      });
      if (discovered && discovered !== ledgerId) {
        ledgerId = discovered;
        updateSyncSettings(current, { ledgerId });
        setState?.(current);
        meta = await readMeta();
        if (meta)
          remote = await readCurrent({
            meta,
            onProgress: progress("download"),
          });
      }
    }

    if (!remote) {
      const legacy = await findLegacyBase();
      if (legacy) {
        const localAt = stateTimestamp(getState?.() || current);
        const remoteAt =
          stateTimestamp(legacy.state) || Number(legacy.updatedAt) || 0;
        if (remoteAt > localAt) {
          const migrated = await adoptLegacy(legacy);
          const pushed = await uploadLocal({
            onProgress: progress("upload"),
          });
          return {
            ...pushed,
            adopted: true,
            migrated: true,
            conflict: migrated.conflict,
          };
        }
      }
      return uploadLocal({
        onProgress: progress("upload"),
      });
    }

    const local = getState?.() || current;
    const action = decideSyncAction({ local, remote: remote.payload });
    if (action === "push") {
      return uploadLocal({
        remote,
        onProgress: progress("upload"),
      });
    }
    if (action === "adopt") {
      const { state: next, conflict } = await adoptState(
        remote.payload.state,
        remote.payload,
        { meta: remote.meta },
      );
      return {
        adopted: true,
        pushed: false,
        state: next,
        revision: remote.payload.revision,
        conflict,
      };
    }
    markSynced(remote.payload, { meta: remote.meta });
    return { adopted: false, pushed: false, revision: remote.payload.revision };
  };

  const backup = async (nextPin = "", onProgress) => {
    setPin(nextPin || currentPin);
    const current = getState?.();
    if (!current) throw new Error("الحالة المحلية غير جاهزة للنسخ.");
    ensureRecordUuids(current);
    await ensureFolder(backupsRoot());
    const at = Date.now();
    const name = backupFileName({
      deviceId,
      at,
      nonce: Crypto.randomUUID?.() || String(at),
    });
    onProgress?.({ phase: "prepare", value: 0.05 });
    const payload = buildFullSyncPayload({
      state: current,
      ledgerId,
      deviceId,
      revision: (Number(current.settings?.sync?.lastRemoteRevision) || 0) + 1,
      updatedAt: new Date(at).toISOString(),
    });
    onProgress?.({ phase: "encrypt", value: 0.15 });
    const text = await seal(payload);
    const meta = await dropboxTransport.upload(
      join(backupsRoot(), name),
      text,
      {
        mode: "add",
        onProgress: (value) => onProgress?.({ phase: "upload", ...value }),
      },
    );
    updateSyncSettings(current, { lastBackupAt: new Date(at).toISOString() });
    setState?.(current);
    onStatus(status());
    return {
      status: "uploaded",
      name,
      path: meta?.path_lower || join(backupsRoot(), name),
      meta,
    };
  };

  const listBackups = async () => {
    const entries = (await listAll(dropboxTransport, backupsRoot())).filter(
      isFile,
    );
    return entries
      .filter((entry) => /\.json\.enc$/i.test(String(entry.name || "")))
      .map((entry) => ({
        ...entry,
        name: String(entry.name || ""),
        path: String(entry.path_lower || entry.path_display || ""),
        path_lower: String(entry.path_lower || ""),
        modifiedAt: modifiedAt(entry),
        server_modified: entry.server_modified || "",
        size: Number(entry.size) || 0,
      }))
      .sort((left, right) => right.modifiedAt - left.modifiedAt);
  };

  const deleteBackup = async (path) => {
    const target = String(path || "");
    const root = backupsRoot();
    if (
      !target ||
      target === statePath() ||
      target.split("/").includes("..") ||
      !target.toLowerCase().startsWith(`${root.toLowerCase()}/`)
    )
      throw new Error("مسار النسخة الاحتياطية غير صالح.");
    await dropboxTransport.delete(target);
    return { deleted: true };
  };

  const status = () => {
    const current = getState?.();
    const sync = current?.settings?.sync || {};
    return {
      ledgerId,
      deviceId,
      lastSyncAt: sync.lastSyncAt || "",
      lastBackupAt: sync.lastBackupAt || "",
      lastRevision: Number(sync.lastRemoteRevision) || 0,
      pending: 0,
      conflictDetails: [],
      fullSync: true,
    };
  };

  let operationQueue = Promise.resolve();
  const exclusive = (task) => {
    const next = operationQueue.then(task, task);
    operationQueue = next.catch(() => {});
    return next;
  };

  onStatus(status());

  return {
    get ledgerId() {
      return ledgerId;
    },
    deviceId,
    setPin,
    sync: (nextPin = "", onProgress) =>
      exclusive(async () => {
        setPin(nextPin || currentPin);
        try {
          return await runPhase("sync", syncContext, () =>
            syncOnce(onProgress),
          );
        } finally {
          onStatus(status());
        }
      }),
    backup: (nextPin = "", onProgress) =>
      exclusive(async () => {
        setPin(nextPin || currentPin);
        try {
          return await runPhase(
            "backup",
            () => ({ ...syncContext(), step: "backup" }),
            () => backup(nextPin, onProgress),
          );
        } finally {
          onStatus(status());
        }
      }),
    rotatePin: (oldPin, newPin, onProgress) =>
      exclusive(async () => {
        const next = String(newPin || "");
        if (!/^\d{4,8}$/.test(next))
          throw new Error("رمز النسخ الجديد غير صالح. استخدم 4 إلى 8 أرقام.");
        const previousPin = String(oldPin || currentPin);
        setPin(previousPin);
        try {
          const meta = await readMeta();
          if (!meta) {
            setPin(next);
            return { rotated: false, reason: "missing" };
          }
          const { payload } = await readCurrent({ meta, onProgress });
          setPin(next);
          const uploaded = await writeCurrent(payload, {
            remote: { meta },
            onProgress,
          });
          const current = getState?.();
          if (current) {
            updateSyncSettings(current, {
              ledgerId,
              deviceId,
              ...remoteMetaPatch(uploaded),
            });
            setState?.(current);
          }
          return { rotated: true };
        } catch (error) {
          // The remote copy still answers to the previous PIN, so keep the
          // engine in step with it instead of leaving a PIN that cannot open it.
          setPin(previousPin);
          throw error;
        } finally {
          onStatus(status());
        }
      }),
    listBackups,
    deleteBackup,
    status,
    record: () => [],
    resetForStateReplace: () => {
      const current = getState?.();
      if (!current) return;
      current.ts = Date.now();
      current.dirty = true;
      if (current.settings?.sync) {
        current.settings = {
          ...current.settings,
          sync: {
            ...current.settings.sync,
            lastSyncAt: "",
            lastBackupAt: "",
            lastRemoteRevision: 0,
            lastRemoteUpdatedAt: "",
            lastStateHash: "",
            lastRemoteRev: "",
            lastRemoteServerModified: "",
          },
        };
      }
      setState?.(current);
      onStatus(status());
    },
    createLease: async () => true,
    releaseLease: async () => true,
    resolveConflict: async () => ({ resolved: false }),
  };
};
