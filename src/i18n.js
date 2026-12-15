import EN from "./i18n/en/index.js";

export const SUPPORTED_LANGS = [
  "ar",
  "en",
  "zh",
  "es",
  "hi",
  "pt",
  "ru",
  "fr",
  "bn",
];

export const LANG_LABELS = {
  ar: "العربية",
  en: "English",
  zh: "中文",
  es: "Español",
  hi: "हिन्दी",
  pt: "Português",
  ru: "Русский",
  fr: "Français",
  bn: "বাংলা",
};

export const normalizeLang = (lang) => {
  const value = String(lang || "").toLowerCase();
  if (SUPPORTED_LANGS.includes(value)) return value;
  const base = value.split(/[-_]/)[0];
  return SUPPORTED_LANGS.includes(base) ? base : "ar";
};

const DICTS = { en: EN };
const LOADERS = {
  zh: () => import("./i18n/zh/index.js"),
  es: () => import("./i18n/es/index.js"),
  hi: () => import("./i18n/hi/index.js"),
  pt: () => import("./i18n/pt/index.js"),
  ru: () => import("./i18n/ru/index.js"),
  fr: () => import("./i18n/fr/index.js"),
  bn: () => import("./i18n/bn/index.js"),
};
const pending = new Map();
const listeners = new Set();

export const onLangLoaded = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const ensureLang = (lang) => {
  const code = normalizeLang(lang);
  if (code === "ar" || DICTS[code]) return Promise.resolve(code);
  if (pending.has(code)) return pending.get(code);
  const loader = LOADERS[code];
  if (!loader) return Promise.resolve(code);
  const task = loader()
    .then((module) => {
      DICTS[code] = module.default;
      for (const listener of listeners) {
        try {
          listener(code);
        } catch (error) {}
      }
      return code;
    })
    .catch(() => code)
    .finally(() => pending.delete(code));
  pending.set(code, task);
  return task;
};

export const isRtl = (lang) => normalizeLang(lang) === "ar";

export const localeOf = (lang) =>
  ({
    ar: "ar",
    en: "en",
    zh: "zh-CN",
    es: "es",
    hi: "hi-IN",
    pt: "pt",
    ru: "ru",
    fr: "fr",
    bn: "bn",
  })[normalizeLang(lang)] || "en";

export const nextLang = (lang) => {
  const index = SUPPORTED_LANGS.indexOf(normalizeLang(lang));
  return SUPPORTED_LANGS[(index + 1) % SUPPORTED_LANGS.length];
};

const lookup = (lang, key) => {
  const code = normalizeLang(lang);
  if (code === "ar") return key;
  return DICTS[code]?.[key] ?? EN[key] ?? key;
};

export const translate = (lang, text, vars) => {
  let out = lookup(lang, String(text ?? ""));
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      out = out.split(`{${key}}`).join(String(value));
    }
  }
  return out;
};

export const countText = (lang, n, one, many) =>
  translate(lang, n === 1 ? one : many, { n });

export const translateError = (lang, error) => {
  const text = String(error?.message || error || "");
  if (normalizeLang(lang) === "ar") return text;
  const direct = lookup(lang, text);
  if (direct !== text) return direct;
  const web = text.match(/^متصفحك \(localStorage: (.+)\)$/);
  if (web)
    return translate(lang, "متصفحك (localStorage: {path})", {
      path: web[1],
    });
  const index = text.indexOf(": ");
  if (index > 0) {
    const head = text.slice(0, index);
    const body = text.slice(index + 2);
    const translatedHead = lookup(lang, head);
    if (translatedHead !== head) {
      return `${translatedHead}: ${lookup(lang, body)}`;
    }
  }
  return translate(lang, text);
};
