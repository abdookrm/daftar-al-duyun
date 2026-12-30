const store = () => globalThis.localStorage;

/** Every key this app owns in localStorage, with its UTF-16 weight. */
export async function measureStorage() {
  const local = store();
  if (!local) return [];
  const entries = [];
  for (let index = 0; index < local.length; index += 1) {
    const name = local.key(index);
    if (!name) continue;
    entries.push({ name, bytes: String(local.getItem(name) || "").length });
  }
  return entries;
}

export async function clearStorage(entries = []) {
  const local = store();
  if (!local) return 0;
  let removed = 0;
  for (const entry of entries) {
    try {
      local.removeItem(entry.name);
      removed += 1;
    } catch {
      // Ignore a key the browser refuses to drop and keep going.
    }
  }
  return removed;
}
