import * as Crypto from "expo-crypto";
import { decryptBackupState, encryptBackupState } from "../backup-crypto.js";
import { dropboxTransport } from "../dropbox.js";
import { createDropboxLog, discoverRemoteLedger } from "./dropbox-log.js";
import { ensureRecordUuids } from "./delta-core.js";
import { createSyncEngine } from "./engine.js";
import {
  ensureSyncIdentity,
  getDeviceId,
  updateSyncSettings,
} from "./identity.js";
import { outboxFromJSON } from "./outbox.js";
import {
  readOutbox,
  readSyncMeta,
  writeOutbox,
  writeSyncMeta,
} from "./outbox-store.js";

export const createDropboxSync = async ({
  state,
  setState,
  getState,
  onStatus = () => {},
  pin = "",
} = {}) => {
  const deviceId = await getDeviceId();
  const identity = ensureSyncIdentity(state, deviceId);
  if (state) {
    ensureRecordUuids(state);
    setState?.(state);
  }
  let ledgerId = identity.ledgerId;
  const remoteLedgerId = await discoverRemoteLedger({
    transport: dropboxTransport,
    currentLedgerId: ledgerId,
  }).catch(() => null);
  if (remoteLedgerId && remoteLedgerId !== ledgerId) {
    ledgerId = remoteLedgerId;
    identity.ledgerId = ledgerId;
    updateSyncSettings(state, { ledgerId });
    setState?.(state);
  }
  const persistedOutbox =
    (await readOutbox(ledgerId).catch(() => null)) ||
    state?.settings?.sync?.pending ||
    null;
  const meta = (await readSyncMeta(ledgerId).catch(() => null)) || {};
  const outbox = outboxFromJSON(persistedOutbox, { ledgerId, deviceId });
  let currentPin = String(pin || "");

  const seal = async (value) => {
    if (!/^\d{4,8}$/.test(currentPin))
      throw new Error("أدخل رمز PIN مرة واحدة لتشفير المزامنة.");
    const envelope = await encryptBackupState(value, currentPin, {
      salt: Crypto.getRandomBytes(16),
      nonce: Crypto.getRandomBytes(24),
    });
    return JSON.stringify(envelope);
  };
  const open = async (text) => {
    if (!/^\d{4,8}$/.test(currentPin))
      throw new Error("أدخل رمز PIN مرة واحدة لفك تشفير المزامنة.");
    return decryptBackupState(text, currentPin);
  };

  const log = createDropboxLog({
    ledgerId,
    deviceId,
    transport: dropboxTransport,
    seal,
    open,
  });

  const engine = createSyncEngine({
    ledgerId,
    deviceId,
    outbox,
    log,
    getState,
    setState,
    baseRevision: Number(meta.baseRevision) || 0,
    initialConflicts: Array.isArray(meta.conflictDetails)
      ? meta.conflictDetails
      : [],
    initialLastSyncAt: meta.lastSyncAt || "",
    initialLastBackupAt: meta.lastBackupAt || "",
    pin: async () => currentPin,
    onMeta: (value) => {
      writeSyncMeta(ledgerId, value).catch(() => {});
      onStatus(value);
    },
  });
  engine.cursor = String(meta.cursor || "");
  onStatus(engine.status());

  const persist = async () => {
    await writeOutbox(ledgerId, outbox.toJSON());
    await writeSyncMeta(ledgerId, engine.status());
  };

  const reflect = () => {
    const current = getState?.();
    if (!current) return;
    updateSyncSettings(current, {
      pending: outbox.toJSON(),
      lastRevision: engine.lastRevision,
      baseRevision: engine.baseRevision,
      cursor: engine.cursor,
    });
    setState?.(current);
  };

  const setPin = (value) => {
    currentPin = String(value || "");
  };

  let operationQueue = Promise.resolve();
  const exclusive = (task) => {
    const next = operationQueue.then(task, task);
    operationQueue = next.catch(() => {});
    return next;
  };

  return {
    ledgerId,
    deviceId,
    engine,
    log,
    outbox,
    setPin,
    record: (before, after) => {
      const ops = engine.record(before, after);
      if (after?.settings?.sync) after.settings.sync.pending = outbox.toJSON();
      persist().catch(() => {});
      return ops;
    },
    sync: (nextPin = "", onProgress) =>
      exclusive(async () => {
        setPin(nextPin || currentPin);
        const result = await engine.sync({ onProgress });
        await persist();
        reflect();
        return result;
      }),
    backup: (nextPin = "", onProgress) =>
      exclusive(async () => {
        setPin(nextPin || currentPin);
        const result = await engine.backup({ onProgress });
        await persist();
        reflect();
        return result;
      }),
    restoreBase: (path, nextPin = "", onProgress) =>
      exclusive(async () => {
        setPin(nextPin || currentPin);
        const result = await engine.restoreBase(path, { onProgress });
        await persist();
        reflect();
        return result;
      }),
    resetForStateReplace: () =>
      exclusive(async () => {
        engine.reset();
        await persist();
        reflect();
      }),
    resolveConflict: (conflict, choice) =>
      exclusive(async () => {
        const result = await engine.resolveConflict(conflict, choice);
        await persist();
        reflect();
        return result;
      }),
    deleteBackup: (path, options = {}) =>
      exclusive(async () => {
        const result = await engine.deleteBackup(path, options);
        await persist();
        reflect();
        return result;
      }),
    listBackups: () => log.listBackups(),
    createLease: (path, options) => engine.createLease(path, options),
    releaseLease: (path) => engine.releaseLease(path),
    status: () => engine.status(),
    persist,
  };
};
