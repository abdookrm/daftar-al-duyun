const { contextBridge, ipcRenderer } = require("electron");

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld("daftarDesktop", {
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
  flatpak: Boolean(process.env.FLATPAK_ID),
  portable: Boolean(process.env.PORTABLE_EXECUTABLE_FILE),
  packageType: process.env.FLATPAK_ID
    ? "flatpak"
    : process.env.APPIMAGE
      ? "appimage"
      : "",
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
  appInfo: () => invoke("desktop:app-info"),
  openExternal: (url) => invoke("desktop:open-external", url),
  copyText: (text) => invoke("desktop:copy-text", text),
  installUpdate: (payload) => invoke("desktop:install-update", payload),
  fetchUpdateManifest: (url) =>
    invoke("desktop:fetch-update-manifest", url),
  showUpdateFile: () => invoke("desktop:show-update-file"),
  notify: (title, body) => invoke("desktop:notify", { title, body }),
  pickDatabase: () => invoke("desktop:pick-database"),
  readDatabase: (filePath) => invoke("desktop:read-database", filePath),
  savePdf: (payload) => invoke("desktop:save-pdf", payload),
  syncStart: (payload) => invoke("desktop:sync-start", payload),
  syncUpdate: (payload) => invoke("desktop:sync-update", payload),
  syncStatus: () => invoke("desktop:sync-status"),
  syncStop: () => invoke("desktop:sync-stop"),
  secureStore: {
    get: (key) => invoke("secure-store:get", key),
    set: (key, value) => invoke("secure-store:set", key, value),
    delete: (key) => invoke("secure-store:delete", key),
  },
  onDropboxAuthUrl: (callback) => {
    const listener = (_event, url) => callback(url);
    ipcRenderer.on("dropbox-auth-url", listener);
    return () => ipcRenderer.removeListener("dropbox-auth-url", listener);
  },
  dropboxReady: () => invoke("desktop:dropbox-ready"),
});
