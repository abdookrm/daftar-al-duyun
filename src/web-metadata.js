import { Platform } from "react-native";
import {
  appDescription,
  appLanguage,
  appName,
  appShortDescription,
  deviceLocale,
} from "./app-metadata";
import { APP_FONT_STACK, APP_MONO_FONT_STACK } from "./fonts.js";
import { isRtl, normalizeLang } from "./i18n.js";

const ensureMeta = (name, attribute = "name") => {
  let node = document.querySelector(`meta[${attribute}="${name}"]`);
  if (!node) {
    node = document.createElement("meta");
    node.setAttribute(attribute, name);
    document.head.appendChild(node);
  }
  return node;
};

const ensureManifest = () => {
  let link = document.querySelector('link[rel="manifest"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "manifest";
    document.head.appendChild(link);
  }
  return link;
};

const ensureFontFallback = () => {
  const id = "app-font-fallback";
  let style = document.getElementById(id);
  if (!style) {
    style = document.createElement("style");
    style.id = id;
    document.head.appendChild(style);
  }
  style.textContent = `
    :root, html, body { font-family: ${APP_FONT_STACK}; }
    body, button, input, select, textarea { font-family: inherit; }
    #root, #root * { font-family: inherit; }
    #root code, #root pre, #root kbd, #root samp { font-family: ${APP_MONO_FONT_STACK}; }
  `;
};

export const applyDeviceWebMetadata = () => {
  if (Platform.OS !== "web" || typeof document === "undefined") return;

  const locale = deviceLocale();
  const lang = appLanguage(locale);
  const name = appName(locale);
  const shortDescription = appShortDescription(locale);

  ensureFontFallback();
  document.title = name;
  ensureMeta("description").content = shortDescription;
  ensureMeta("application-name").content = name;
  ensureMeta("apple-mobile-web-app-title").content = name;
  ensureMeta("og:title", "property").content = name;
  ensureMeta("og:description", "property").content = shortDescription;

  const manifest = {
    name,
    short_name: name,
    description: appDescription(locale),
    lang: normalizeLang(lang),
    dir: isRtl(lang) ? "rtl" : "ltr",
    start_url: window.location.pathname || "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#15803d",
  };
  const blob = new Blob([JSON.stringify(manifest)], {
    type: "application/manifest+json",
  });
  ensureManifest().href = URL.createObjectURL(blob);
};
