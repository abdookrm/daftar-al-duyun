const SQLITE_MAGIC = "SQLite format 3\u0000";

export const isSqliteBytes = (bytes) => {
  if (!bytes || bytes.length < SQLITE_MAGIC.length) return false;
  for (let index = 0; index < SQLITE_MAGIC.length; index += 1) {
    if (bytes[index] !== SQLITE_MAGIC.charCodeAt(index)) return false;
  }
  return true;
};

export const isSqliteText = (text) =>
  String(text || "").startsWith("SQLite format 3");
