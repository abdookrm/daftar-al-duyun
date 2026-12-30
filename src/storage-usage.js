import * as FS from "expo-file-system/legacy";

const dir = () => FS.documentDirectory || "";

/** Every file the app owns in its document directory, with its size. */
export async function measureStorage() {
  const base = dir();
  if (!base) return [];
  const names = await FS.readDirectoryAsync(base).catch(() => []);
  const entries = [];
  for (const name of names) {
    const info = await FS.getInfoAsync(base + name, { size: true }).catch(
      () => null,
    );
    entries.push({ name, bytes: Number(info?.size) || 0 });
  }
  return entries;
}

export async function clearStorage(entries = []) {
  const base = dir();
  if (!base) return 0;
  let removed = 0;
  for (const entry of entries) {
    try {
      await FS.deleteAsync(base + entry.name, { idempotent: true });
      removed += 1;
    } catch {
      // A file that refuses to delete is not worth failing the whole cleanup.
    }
  }
  return removed;
}
