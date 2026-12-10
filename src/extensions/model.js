import { EXTENSION_TYPES } from "./catalog.js";

const clean = (value, fallback = "") =>
  typeof value === "string" ? value.trim() : fallback;

export function normalizeExtension(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = clean(raw.id);
  if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(id)) return null;
  const type = clean(raw.type);
  if (!EXTENSION_TYPES.includes(type)) return null;
  const config =
    raw.config && typeof raw.config === "object" && !Array.isArray(raw.config)
      ? raw.config
      : {};
  return {
    id,
    type,
    version: clean(raw.version, "1.0.0"),
    name: clean(raw.name, id),
    nameAr: clean(raw.nameAr, clean(raw.name, id)),
    description: clean(raw.description),
    descriptionAr: clean(raw.descriptionAr, clean(raw.description)),
    provider: clean(raw.provider),
    license: clean(raw.license),
    homepage: clean(raw.homepage),
    category: clean(raw.category, type),
    config,
  };
}

export function normalizeCatalog(raw) {
  const list = Array.isArray(raw) ? raw : raw?.extensions;
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list
    .map(normalizeExtension)
    .filter((item) => item && !seen.has(item.id) && seen.add(item.id))
    .slice(0, 50);
}

export function installedIds(settings) {
  const ids = settings?.extensions?.installed;
  return Array.isArray(ids)
    ? ids.filter((id) => typeof id === "string")
    : [];
}

export function isInstalled(settings, id) {
  return installedIds(settings).includes(id);
}

export function setInstalled(settings, id, installed) {
  const current = installedIds(settings);
  const next = installed
    ? Array.from(new Set([...current, id]))
    : current.filter((item) => item !== id);
  return {
    ...(settings || {}),
    extensions: {
      ...(settings?.extensions || {}),
      installed: next,
    },
  };
}
