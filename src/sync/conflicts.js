import { createConflict, MONEY_FIELDS, opFields } from "./delta-core.js";

const list = (value) => (Array.isArray(value) ? value : []);
const entityOf = (entry) => String(entry?.entityUuid || "");
const actionOf = (entry) => String(entry?.type || "").split(".")[1] || "";
const kindOf = (entry) => String(entry?.type || "").split(".")[0] || "";

const fieldsOf = (entry) => {
  if (actionOf(entry) === "update") return opFields(entry);
  if (actionOf(entry) === "create") return Object.keys(entry?.payload || {});
  return [];
};

const overlap = (left, right) => {
  const rightSet = new Set(right);
  return left.filter((field) => rightSet.has(field));
};

const severityFor = (fields) =>
  fields.some((field) => MONEY_FIELDS.has(field)) ? "money" : "field";

export const detectConflicts = (localOps, remoteOps) => {
  const conflicts = [];
  const remoteByEntity = new Map();
  for (const remote of list(remoteOps)) {
    if (!entityOf(remote)) continue;
    const entries = remoteByEntity.get(entityOf(remote)) || [];
    entries.push(remote);
    remoteByEntity.set(entityOf(remote), entries);
  }

  for (const local of list(localOps)) {
    const remoteEntries = remoteByEntity.get(entityOf(local));
    if (!remoteEntries?.length) continue;
    for (const remote of remoteEntries) {
      if (String(local.opId) === String(remote.opId)) continue;
      if (kindOf(local) !== kindOf(remote)) continue;
      if (kindOf(local) === "settings") {
        const fields = overlap(fieldsOf(local), fieldsOf(remote));
        if (fields.length)
          conflicts.push(
            createConflict({
              entityUuid: entityOf(local),
              fields,
              local,
              remote,
              reason: "settings-overlap",
              severity: "field",
            }),
          );
        continue;
      }

      const localAction = actionOf(local);
      const remoteAction = actionOf(remote);
      if (localAction === "delete" || remoteAction === "delete") {
        if (localAction === "delete" && remoteAction === "delete") continue;
        conflicts.push(
          createConflict({
            entityUuid: entityOf(local),
            fields: fieldsOf(local).length ? fieldsOf(local) : fieldsOf(remote),
            local,
            remote,
            reason: "delete-vs-edit",
            severity: "delete",
          }),
        );
        continue;
      }

      const fields = overlap(fieldsOf(local), fieldsOf(remote));
      if (!fields.length) continue;
      if (severityFor(fields) === "money") {
        conflicts.push(
          createConflict({
            entityUuid: entityOf(local),
            fields,
            local,
            remote,
            reason: "money-overlap",
            severity: "money",
          }),
        );
      }
    }
  }
  return conflicts;
};

export const conflictKey = (conflict) =>
  `${conflict.entityUuid}:${(conflict.fields || []).sort().join(",")}`;

export const conflictNeedsUser = (conflict) =>
  conflict?.severity === "money" || conflict?.severity === "delete";

export const resolveConflict = (conflict, choice) => {
  if (!conflict) return null;
  if (choice === "local") return conflict.local || null;
  if (choice === "remote") return conflict.remote || null;
  if (choice === "merge") {
    const local = conflict.local || {};
    const remote = conflict.remote || {};
    const fields = new Set(conflict.fields || []);
    if (actionOf(local) === "update" && actionOf(remote) === "update") {
      return {
        ...local,
        patch: {
          ...(local.patch || {}),
          ...Object.fromEntries(
            Object.entries(remote.patch || {}).filter(([key]) =>
              fields.has(key),
            ),
          ),
        },
      };
    }
  }
  return null;
};

export const summarizeConflicts = (conflicts) =>
  list(conflicts).map((conflict) => ({
    entityUuid: conflict.entityUuid,
    fields: conflict.fields,
    severity: conflict.severity,
    reason: conflict.reason,
  }));
