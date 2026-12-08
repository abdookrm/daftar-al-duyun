const { contextBridge, ipcRenderer } = require("electron");

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld("daftarDesktop", {
  isDesktop: true,
  platform: process.platform,
  arch: process.arch,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
  appInfo: () => invoke("desktop:app-info"),
  openExternal: (url) => invoke("desktop:open-external", url),
  notify: (title, body) => invoke("desktop:notify", { title, body }),
  pickDatabase: () => invoke("desktop:pick-database"),
  readDatabase: (filePath) => invoke("desktop:read-database", filePath),
  secureStore: {
    get: (key) => invoke("secure-store:get", key),
    set: (key, value) => invoke("secure-store:set", key, value),
    delete: (key) => invoke("secure-store:delete", key),
  },
});
