// Dropbox models WriteMode.update as a tagged union that carries the rev, so
// {"mode":"update","rev":"..."} is rejected with HTTP 400 and a plain-text
// message. The wire format has to be
// {"path":"...","mode":{".tag":"update","update":"<rev>"}}.
export const writeModeArg = (mode = "add", rev = "") => {
  const target = String(mode || "add").trim() || "add";
  if (target !== "update") return target;
  const value = String(rev || "").trim();
  // Without a rev there is nothing to compare against, so overwrite is the
  // only mode Dropbox accepts.
  return value ? { ".tag": "update", update: value } : "overwrite";
};

export const uploadCommitArg = (path, { mode = "add", rev = "" } = {}) => ({
  path,
  mode: writeModeArg(mode, rev),
  autorename: false,
  mute: true,
  ...(String(mode) === "add" ? { strict_conflict: true } : null),
});
