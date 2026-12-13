import { hashJson, verifyDelta } from "./delta-core.js";

const list = (value) => (Array.isArray(value) ? value : []);
const nowMs = () => Date.now();

export class SyncConflictError extends Error {
  constructor(message, code = "sync_conflict", details = {}) {
    super(message);
    this.name = "SyncConflictError";
    this.code = code;
    this.details = details;
  }
}

const isConflict = (error) =>
  /conflict|already_exists|path\/conflict|409/i.test(
    String(error?.message || error?.error_summary || error || ""),
  );

const isBadRequest = (error) =>
  /HTTP 400|bad_request|malformed/i.test(
    String(error?.message || error?.error_summary || error || ""),
  );

const join = (...parts) =>
  `/${parts
    .flatMap((part) => String(part || "").split("/"))
    .filter(Boolean)
    .join("/")}`;

const safeName = (value) =>
  String(value || "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "item";

const encode = (value) => JSON.stringify(value);

const decode = (value) => {
  const parsed = JSON.parse(value);
  if (!parsed || typeof parsed !== "object")
    throw new Error("ملف مزامنة غير صالح.");
  return parsed;
};

export const createDropboxLog = ({
  ledgerId,
  deviceId,
  transport,
  root = "/Apps/Daftar",
  seal = async (value) => encode(value),
  open = async (value) => decode(value),
  now = nowMs,
} = {}) => {
  if (!ledgerId) throw new Error("ledgerId مطلوب.");
  if (!deviceId) throw new Error("deviceId مطلوب.");
  if (!transport) throw new Error("Dropbox transport مطلوب.");

  const ledgerRoot = join(root, "ledgers", ledgerId);
  const basesRoot = join(ledgerRoot, "bases");
  const deltasRoot = join(ledgerRoot, "deltas");
  const leasesRoot = join(ledgerRoot, "leases");
  const tombstonesRoot = join(ledgerRoot, "tombstones");
  const devicesRoot = join(ledgerRoot, "devices");
  const manifestPath = join(ledgerRoot, "manifest.json.enc");

  const ensure = async (path) => {
    const parts = String(path || "")
      .split("/")
      .filter(Boolean);
    let current = "";
    for (const part of parts) {
      current += `/${part}`;
      try {
        await transport.createFolder?.(current);
      } catch (error) {
        if (!isConflict(error)) throw error;
      }
    }
  };

  const upload = async (
    path,
    value,
    { mode = "add", rev, returnExisting = true } = {},
  ) => {
    const text = await seal(value);
    try {
      return await transport.upload(path, text, { mode, rev });
    } catch (error) {
      if (
        mode === "add" &&
        returnExisting &&
        (isConflict(error) || isBadRequest(error))
      ) {
        const existing = await transport.getMetadata(path).catch(() => null);
        if (existing) return existing;
      }
      throw error;
    }
  };

  const read = async (path) => {
    try {
      const text = await transport.download(path);
      return await open(text);
    } catch (error) {
      if (/not_found|not found|404/i.test(String(error?.message || error)))
        return null;
      throw error;
    }
  };

  const deltaPath = (delta) =>
    join(
      deltasRoot,
      deviceId,
      `${String(Number(delta.revision) || 0).padStart(6, "0")}-${String(
        delta.hash || hashJson(delta),
      ).slice(0, 16)}.json.enc`,
    );

  const basePath = (revision, hash = "") =>
    join(
      basesRoot,
      `${String(Number(revision) || 0).padStart(6, "0")}-${safeName(
        deviceId,
      )}${hash ? `-${String(hash).slice(0, 12)}` : ""}.json.enc`,
    );

  const leasePath = (backupPath) =>
    join(
      leasesRoot,
      `${safeName(backupPath.split("/").pop())}-${safeName(deviceId)}.json`,
    );

  const tombstonePath = (backupPath) =>
    join(tombstonesRoot, `${safeName(backupPath.split("/").pop())}.json`);

  const pushDelta = async (delta) => {
    if (!verifyDelta(delta))
      throw new SyncConflictError("ملف Delta تالف.", "invalid_delta");
    await ensure(deltasRoot);
    const path = deltaPath(delta);
    const metadata = await upload(path, delta);
    return { path, metadata };
  };

  const pushBase = async (state, { revision, pin: _pin } = {}) => {
    await ensure(basesRoot);
    const payload = {
      format: "daftar-al-duyun-base",
      version: 1,
      ledgerId,
      deviceId,
      revision: Math.max(1, Number(revision) || 1),
      createdAt: new Date(now()).toISOString(),
      state,
    };
    const path = basePath(payload.revision, hashJson(payload));
    const metadata = await upload(path, payload);
    return { path, revision: payload.revision, metadata };
  };

  const readManifest = async () => {
    let metadata = null;
    try {
      metadata = await transport.getMetadata?.(manifestPath);
    } catch (error) {}
    let value = null;
    try {
      value = await read(manifestPath);
    } catch (error) {
      value = null;
    }
    if (!value)
      return metadata?.rev ? { rev: metadata.rev, unreadable: true } : null;
    return { ...value, rev: metadata?.rev || value.rev };
  };

  const writeManifest = async (manifest, { expectedRev } = {}) => {
    await ensure(ledgerRoot);
    const { unreadable: _unreadable, ...manifestData } = manifest || {};
    const next = {
      ...manifestData,
      ledgerId,
      updatedAt: new Date(now()).toISOString(),
    };
    try {
      return await upload(manifestPath, next, {
        mode: expectedRev ? "update" : "add",
        rev: expectedRev,
        returnExisting: false,
      });
    } catch (error) {
      if (manifest.unreadable && (isConflict(error) || isBadRequest(error))) {
        let metadata = null;
        try {
          metadata = await transport.getMetadata?.(manifestPath);
        } catch (error) {}
        if (metadata?.rev) {
          try {
            return await upload(manifestPath, next, {
              mode: "update",
              rev: metadata.rev,
              returnExisting: false,
            });
          } catch (retryError) {
            if (isConflict(retryError) || isBadRequest(retryError))
              throw new SyncConflictError(
                "تغيّر Manifest أثناء الكتابة. أعد المحاولة.",
                "manifest_conflict",
              );
            throw retryError;
          }
        }
      }
      if (isConflict(error))
        throw new SyncConflictError(
          "تغيّر Manifest أثناء الكتابة. أعد المحاولة.",
          "manifest_conflict",
        );
      throw error;
    }
  };

  const pull = async ({ cursor = "", seen = new Set() } = {}) => {
    let payload;
    if (cursor) {
      payload = await transport.listContinue(cursor);
    } else {
      await ensure(ledgerRoot);
      payload = await transport.list(ledgerRoot, { recursive: true });
    }
    const entries = [...list(payload?.entries)];
    let page = payload;
    while (page?.has_more && page?.cursor) {
      page = await transport.listContinue(page.cursor);
      entries.push(...list(page?.entries));
    }
    const deltas = [];
    const bases = [];
    for (const entry of entries) {
      const path = String(entry?.path_lower || entry?.path_display || "");
      if (!path.endsWith(".json.enc")) continue;
      if (seen.has(path)) continue;
      if (!path.includes("/deltas/") && !path.includes("/bases/")) continue;
      const value = await read(path);
      if (!value) continue;
      if (path.includes("/deltas/")) {
        if (!verifyDelta(value))
          throw new SyncConflictError(
            "Delta تالف أثناء السحب.",
            "invalid_delta",
          );
        deltas.push({ ...value, path });
      } else {
        bases.push({ ...value, path });
      }
    }
    deltas.sort(
      (left, right) =>
        Number(left.revision) - Number(right.revision) ||
        String(left.deviceId).localeCompare(String(right.deviceId)) ||
        String(left.hash).localeCompare(String(right.hash)),
    );
    bases.sort((left, right) => Number(left.revision) - Number(right.revision));
    return {
      deltas,
      bases,
      cursor: String(page?.cursor || payload?.cursor || cursor || ""),
      hasMore: Boolean(page?.has_more),
    };
  };

  const listBackups = async () => {
    await ensure(basesRoot);
    const payload = await transport.list(basesRoot, { recursive: false });
    const entries = [...list(payload?.entries)];
    let page = payload;
    while (page?.has_more && page?.cursor) {
      page = await transport.listContinue(page.cursor);
      entries.push(...list(page?.entries));
    }
    return entries
      .filter((entry) => entry?.[".tag"] === "file")
      .map((entry) => ({
        path: String(entry.path_display || entry.path_lower || ""),
        name: String(entry.name || ""),
        size: Number(entry.size) || 0,
        rev: String(entry.rev || ""),
        revision: Number(String(entry.name || "").match(/^(\d+)/)?.[1]) || 0,
        modifiedAt: String(entry.server_modified || ""),
      }))
      .sort((left, right) =>
        String(right.modifiedAt).localeCompare(String(left.modifiedAt)),
      );
  };

  const createLease = async (backupPath, { ttlMs = 15 * 60 * 1000 } = {}) => {
    await ensure(leasesRoot);
    const lease = {
      backupPath,
      deviceId,
      createdAt: new Date(now()).toISOString(),
      expiresAt: now() + Math.max(60000, Number(ttlMs) || 0),
    };
    await upload(leasePath(backupPath), lease, { mode: "overwrite" });
    return lease;
  };

  const releaseLease = async (backupPath) => {
    try {
      await transport.delete(leasePath(backupPath));
      return true;
    } catch (error) {
      if (/not_found|not found|404/i.test(String(error?.message || error)))
        return true;
      throw error;
    }
  };

  const activeLeases = async (backupPath) => {
    await ensure(leasesRoot);
    const payload = await transport.list(leasesRoot, { recursive: false });
    const prefix = safeName(backupPath.split("/").pop()).toLowerCase();
    const leases = [];
    for (const entry of list(payload?.entries)) {
      const path = String(entry.path_lower || entry.path_display || "");
      if (!path.includes(prefix)) continue;
      const lease = await read(path).catch(() => null);
      if (lease && Number(lease.expiresAt) > now()) leases.push(lease);
    }
    return leases;
  };

  const tombstone = async (backupPath, reason = "user-delete") => {
    await ensure(tombstonesRoot);
    const value = {
      backupPath,
      deviceId,
      reason,
      deletedAt: new Date(now()).toISOString(),
    };
    await upload(tombstonePath(backupPath), value, { mode: "overwrite" });
    return value;
  };

  const deleteBackupSafe = async (
    backupPath,
    { replacementPath = "", force = false, keepLast = 1 } = {},
  ) => {
    const bases = await listBackups();
    const samePath = (left, right) =>
      String(left || "").toLowerCase() === String(right || "").toLowerCase();
    if (!bases.some((entry) => samePath(entry.path, backupPath)))
      return { deleted: false, alreadyMissing: true };
    const manifest = await readManifest().catch(() => null);
    const active = samePath(manifest?.basePath, backupPath);
    const leases = await activeLeases(backupPath);
    if (leases.length && !force)
      throw new SyncConflictError(
        "جهاز آخر يستعيد من هذه النسخة الآن.",
        "leased",
        { leases },
      );
    if (active) {
      if (!replacementPath)
        throw new SyncConflictError(
          "هذه النسخة هي نقطة الاستعادة الحالية. أنشئ نسخة بديلة أولًا.",
          "active_base",
        );
      if (!bases.some((entry) => samePath(entry.path, replacementPath)))
        throw new SyncConflictError(
          "النسخة البديلة غير موجودة.",
          "missing_replacement",
        );
      const nextManifest = {
        ...(manifest || {}),
        basePath: replacementPath,
        revision: Number(
          bases.find((entry) => samePath(entry.path, replacementPath))
            ?.revision,
        ),
      };
      await writeManifest(nextManifest, { expectedRev: manifest?.rev });
    } else if (bases.length <= Math.max(1, Number(keepLast) || 1) && !force) {
      throw new SyncConflictError(
        "لا يمكن حذف آخر نسخة احتياطية.",
        "last_base",
      );
    }
    await tombstone(backupPath);
    try {
      await transport.delete(backupPath);
    } catch (error) {
      if (!/not_found|not found|404/i.test(String(error?.message || error)))
        throw error;
    }
    return { deleted: true };
  };

  const heartbeat = async ({ lastBaseRevision = 0, lastRevision = 0 } = {}) => {
    await ensure(devicesRoot);
    const value = {
      deviceId,
      lastBaseRevision: Math.max(0, Number(lastBaseRevision) || 0),
      lastRevision: Math.max(0, Number(lastRevision) || 0),
      updatedAt: new Date(now()).toISOString(),
    };
    await upload(join(devicesRoot, `${safeName(deviceId)}.json`), value, {
      mode: "overwrite",
    });
    return value;
  };

  return {
    ledgerId,
    deviceId,
    root,
    ledgerRoot,
    manifestPath,
    deltaPath,
    basePath,
    pushDelta,
    pushBase,
    pull,
    listBackups,
    readManifest,
    writeManifest,
    createLease,
    releaseLease,
    activeLeases,
    deleteBackupSafe,
    tombstone,
    heartbeat,
    read,
    upload,
  };
};
