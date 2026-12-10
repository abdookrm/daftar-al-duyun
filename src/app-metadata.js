import metadata from "../app-metadata.json";

export const appLanguage = (locale) =>
  String(locale || "")
    .toLowerCase()
    .startsWith("ar")
    ? "ar"
    : "en";

export const deviceLocale = () => {
  if (typeof navigator === "undefined") return "en";
  return navigator.languages?.[0] || navigator.language || "en";
};

export const appName = (locale) => metadata.name[appLanguage(locale)];
export const appShortDescription = (locale) =>
  metadata.shortDescription[appLanguage(locale)];
export const appDescription = (locale) =>
  metadata.description[appLanguage(locale)];
