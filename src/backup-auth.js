import {
  MAX_PBKDF2_ITERATIONS,
  PBKDF2_ITERATIONS,
  verifyPinHash,
} from "./pin-crypto.js";

export const BACKUP_PROOF_VERSION = 1;

export const normalizeBackupProof = (proof) => {
  if (!proof || typeof proof !== "object") return null;
  const salt = String(proof.salt || "");
  const hash = String(proof.hash || "");
  if (!salt || !hash || salt.length > 256 || hash.length > 256) return null;
  const iterations = Number(proof.iterations) || PBKDF2_ITERATIONS;
  if (
    !Number.isFinite(iterations) ||
    iterations < 10000 ||
    iterations > MAX_PBKDF2_ITERATIONS
  )
    return null;
  return {
    v: Math.max(1, Number(proof.v) || BACKUP_PROOF_VERSION),
    salt,
    hash,
    iterations,
  };
};

export const backupProofFromLock = (lockConfig) => {
  if (!lockConfig?.salt || !lockConfig?.hash) return null;
  if (Number(lockConfig.v) < 2) return null;
  return normalizeBackupProof({
    v: 2,
    salt: lockConfig.salt,
    hash: lockConfig.hash,
    iterations: lockConfig.iterations,
  });
};

export const hasBackupProof = (proof) => Boolean(normalizeBackupProof(proof));

export const canCreateCloudBackup = (lockConfig) =>
  Boolean(backupProofFromLock(lockConfig));

export const canSyncCloudBackup = (lockConfig, proof) =>
  Boolean(backupProofFromLock(lockConfig) && hasBackupProof(proof));

export async function verifyBackupPassword(pin, proof) {
  const normalized = normalizeBackupProof(proof);
  if (!normalized) return false;
  if (!/^\d{4,8}$/.test(String(pin || ""))) return false;
  return verifyPinHash(String(pin), normalized);
}
