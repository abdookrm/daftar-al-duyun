import { Platform } from "react-native";
import {
  appDescription,
  appLanguage,
  appName,
  appShortDescription,
  deviceLocale,
} from "./app-metadata";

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

export const applyDeviceWebMetadata = () => {
  if (Platform.OS !== "web" || typeof document === "undefined") return;

  const locale = deviceLocale();
  const lang = appLanguage(locale);
  const name = appName(locale);
  const shortDescription = appShortDescription(locale);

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
    lang,
    dir: lang === "ar" ? "rtl" : "ltr",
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
