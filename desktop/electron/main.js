const {
  app,
  BrowserWindow,
  clipboard,
  Menu,
  Notification,
  dialog,
  ipcMain,
  nativeTheme,
  net,
  protocol,
  safeStorage,
  session,
  shell,
} = require("electron");
const {
  accessSync,
  constants: fsConstants,
  realpathSync,
} = require("node:fs");
const { createHash } = require("node:crypto");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const { startSyncServer } = require("./sync-server");

const APP_ORIGIN = "app://bundle";
const WEB_DIR = path.join(__dirname, "web");
const APP_NAMES = { ar: "دفتر الديون", en: "Debt Ledger" };
const desktopAppName = () =>
  String(app.getLocale()).toLowerCase().startsWith("ar")
    ? APP_NAMES.ar
    : APP_NAMES.en;
const LOCK_KEY = "daftar-al-duyun.app-lock";
const SYNC_PAIRING_KEY = "daftar-al-duyun.sync-pairing";
const TELEGRAM_TOKEN_KEY = "daftar-al-duyun.telegram-token";
const TELEGRAM_DEVICE_TOKEN_KEY = "daftar-al-duyun.telegram-device-token";
const TELEGRAM_ACCOUNT_TOKEN_KEY = "daftar-al-duyun.telegram-account-token";
const TELEGRAM_LOGIN_STATE_KEY = "daftar-al-duyun.telegram-login-state";
const INSTALL_ID_KEY = "daftar-al-duyun.install-id";
const INSTALL_PING_KEY = "daftar-al-duyun.install-ping";
const DROPBOX_SESSION_KEY = "daftar-al-duyun.dropbox-session";
const DROPBOX_PKCE_KEY = "daftar-al-duyun.dropbox-pkce";
const DROPBOX_APP_KEY = "daftar-al-duyun.dropbox-app-key";
const DEVICE_ID_KEY = "daftar-al-duyun.device-id";
const BACKUP_PIN_KEY = "daftar-al-duyun.backup-pin";
const BACKUP_PIN_SETTINGS_KEY = "daftar-al-duyun.backup-pin-settings";
const SECURE_FILES = {
  [LOCK_KEY]: "app-lock.bin",
  [SYNC_PAIRING_KEY]: "sync-pairing.bin",
  [TELEGRAM_TOKEN_KEY]: "telegram-token.bin",
  [TELEGRAM_DEVICE_TOKEN_KEY]: "telegram-device-token.bin",
  [TELEGRAM_ACCOUNT_TOKEN_KEY]: "telegram-account-token.bin",
  [TELEGRAM_LOGIN_STATE_KEY]: "telegram-login-state.bin",
  [INSTALL_ID_KEY]: "install-id.bin",
  [INSTALL_PING_KEY]: "install-ping.bin",
  [DEVICE_ID_KEY]: "device-id.bin",
  [BACKUP_PIN_KEY]: "backup-pin.bin",
  [BACKUP_PIN_SETTINGS_KEY]: "backup-pin-settings.bin",
  [DROPBOX_SESSION_KEY]: "dropbox-session.bin",
  [DROPBOX_PKCE_KEY]: "dropbox-pkce.bin",
  [DROPBOX_APP_KEY]: "dropbox-app-key.bin",
};
const SECURE_KEYS = new Set(Object.keys(SECURE_FILES));
const canonicalSecureKey = (key) => {
  const value = String(key || "");
  return value.startsWith("daftar-al-duyun.beta.")
    ? value.replace("daftar-al-duyun.beta.", "daftar-al-duyun.")
    : value;
};
const secureFile = (key) =>
  path.join(app.getPath("userData"), SECURE_FILES[canonicalSecureKey(key)]);
const MAX_DATABASE_BYTES = 50 * 1024 * 1024;
const UPDATE_URL_PREFIX =
  "https://github.com/abdookrm/daftar-al-duyun/releases/download/";
const MAX_UPDATE_BYTES = 300 * 1024 * 1024;
let lastUpdateFile = "";

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

if (process.platform === "linux") {
  app.commandLine.appendSwitch("ozone-platform-hint", "auto");
}

let mainWindow = null;
let syncController = null;
let pendingDropboxUrl = null;
let dropboxReady = false;

const DROPBOX_PROTOCOL = "daftaralduyun";
const dropboxUrlFrom = (args) =>
  (Array.isArray(args) ? args : []).find((arg) =>
    /^daftaralduyun:\/\//i.test(String(arg || "")),
  ) || null;

const deliverDropboxUrl = (url) => {
  if (!url) return;
  if (!mainWindow || mainWindow.isDestroyed() || !dropboxReady) {
    pendingDropboxUrl = url;
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
  mainWindow.webContents.send("dropbox-auth-url", url);
};

pendingDropboxUrl = dropboxUrlFrom(process.argv);

app.on("open-url", (event, url) => {
  event.preventDefault();
  deliverDropboxUrl(url);
});

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".txt": "text/plain; charset=utf-8",
};

const isAppUrl = (value) => {
  const url = String(value || "");
  return url === APP_ORIGIN || url.startsWith(`${APP_ORIGIN}/`);
};

const isTrustedSender = (event) => isAppUrl(event.senderFrame?.url || "");

const assertTrusted = (event) => {
  if (!isTrustedSender(event)) throw new Error("Untrusted desktop IPC sender");
};

const encryptionAvailable = () => {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch (error) {
    return false;
  }
};

const registerAppProtocol = () => {
  protocol.handle("app", async (request) => {
    if (request.method !== "GET" && request.method !== "HEAD")
      return new Response("Method not allowed", { status: 405 });
    let pathname;
    try {
      const url = new URL(request.url);
      if (url.host !== "bundle")
        return new Response("Not found", { status: 404 });
      pathname = decodeURIComponent(url.pathname);
    } catch (error) {
      return new Response("Bad request", { status: 400 });
    }
    if (!pathname || pathname === "/") pathname = "/index.html";
    const filePath = path.resolve(WEB_DIR, `.${pathname}`);
    if (filePath !== WEB_DIR && !filePath.startsWith(`${WEB_DIR}${path.sep}`))
      return new Response("Forbidden", { status: 403 });
    try {
      const data = await fs.readFile(filePath);
      const headers = {
        "content-type":
          contentTypes[path.extname(filePath).toLowerCase()] ||
          "application/octet-stream",
        "cache-control": "no-cache",
      };
      return new Response(request.method === "HEAD" ? null : data, { headers });
    } catch (error) {
      return new Response("Not found", { status: 404 });
    }
  });
};

const openExternal = async (url) => {
  let parsed;
  try {
    parsed = new URL(String(url || ""));
  } catch (error) {
    return false;
  }
  if (!["http:", "https:", "mailto:"].includes(parsed.protocol)) return false;
  await shell.openExternal(parsed.toString());
  return true;
};

const readSecureValue = async (key) => {
  let data;
  try {
    data = await fs.readFile(secureFile(key));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  if (!data.length) return null;
  if (data[0] === 1) {
    try {
      if (!encryptionAvailable()) return null;
      return safeStorage.decryptString(data.subarray(1));
    } catch (error) {
      return null;
    }
  }
  if (data[0] === 0) {
    const text = data.subarray(1).toString("utf8");
    if (encryptionAvailable())
      await writeSecureValue(key, text).catch(() => {});
    return text;
  }
  return null;
};

const writeSecureValue = async (key, value) => {
  if (!encryptionAvailable())
    throw new Error(
      "التخزين الآمن غير متاح على هذا الجهاز. لن تُحفظ الأسرار بدون تشفير.",
    );
  const text = String(value ?? "");
  let body;
  try {
    body = safeStorage.encryptString(text);
  } catch (error) {
    throw new Error("تعذّر تشفير السر. لن تُحفظ الأسرار بدون تشفير.");
  }
  const file = secureFile(key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, Buffer.concat([Buffer.from([1]), body]), {
    mode: 0o600,
  });
  await fs.chmod(file, 0o600).catch(() => {});
};

const isAllowedUpdateUrl = (url) =>
  String(url || "").startsWith(UPDATE_URL_PREFIX);

const safeUpdateName = (name, fallback) => {
  const base = path
    .basename(String(name || fallback))
    .replace(/[^\w.\-]+/g, "-");
  return base || fallback;
};

const downloadUpdateAsset = async (url, name, sha256 = "") => {
  if (!isAllowedUpdateUrl(url)) throw new Error("رابط التحديث غير صالح");
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "daftar-update-"));
  const file = path.join(directory, safeUpdateName(name, "update"));
  const response = await net.fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error("تعذّر تنزيل التحديث");
  const size = Number(response.headers.get("content-length")) || 0;
  if (size > MAX_UPDATE_BYTES) throw new Error("حجم التحديث غير مناسب");
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > MAX_UPDATE_BYTES) throw new Error("حجم التحديث غير مناسب");
  const expected = String(sha256 || "")
    .trim()
    .toLowerCase();
  const verified = /^[a-f0-9]{64}$/.test(expected);
  if (verified) {
    const actual = createHash("sha256").update(data).digest("hex");
    if (actual !== expected) throw new Error("بصمة التحديث غير مطابقة");
  }
  await fs.writeFile(file, data, { mode: 0o700 });
  return { file, verified };
};

const queryPackageOwner = (command, args) => {
  try {
    return execFileSync(command, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 1500,
    }).trim();
  } catch (error) {
    return "";
  }
};

let detectedPackageType = null;

const linuxPackageType = () => {
  if (detectedPackageType !== null) return detectedPackageType;
  if (process.platform !== "linux") return (detectedPackageType = "");
  if (process.env.FLATPAK_ID) return (detectedPackageType = "flatpak");
  if (process.env.APPIMAGE) return (detectedPackageType = "appimage");
  let executable = path.resolve(process.execPath);
  try {
    executable = realpathSync(executable);
  } catch (error) {}
  const dpkg = queryPackageOwner("dpkg-query", ["-S", executable]);
  if (dpkg && !/no path found|not found/i.test(dpkg))
    return (detectedPackageType = "deb");
  const rpm = queryPackageOwner("rpm", ["-qf", executable]);
  if (rpm && !/not owned|no package/i.test(rpm))
    return (detectedPackageType = "rpm");
  return (detectedPackageType = "");
};

const findCommand = (name) => {
  const dirs = String(process.env.PATH || "").split(path.delimiter);
  for (const dir of dirs) {
    if (!dir) continue;
    const candidate = path.join(dir, name);
    try {
      accessSync(candidate, fsConstants.X_OK);
      return candidate;
    } catch (error) {}
  }
  return "";
};

const manualUpdate = (file, mode) => {
  lastUpdateFile = file;
  shell.showItemInFolder(file);
  return { status: "manual-install-required", file, mode };
};

const launchLinuxPackage = (file, extension) => {
  const pkexec = findCommand("pkexec");
  if (!pkexec) return manualUpdate(file, extension.slice(1));
  const isDeb = extension === ".deb";
  const manager = isDeb ? findCommand("dpkg") : findCommand("dnf");
  const fallback = findCommand(isDeb ? "dpkg" : "rpm");
  const command = manager || fallback;
  if (!command) return manualUpdate(file, extension.slice(1));
  const args = isDeb
    ? [command, "-i", file]
    : manager
      ? [command, "install", "-y", "--nogpgcheck", file]
      : [command, "-Uvh", "--replacepkgs", file];
  const child = spawn(pkexec, args, { detached: true, stdio: "ignore" });
  child.unref();
  lastUpdateFile = file;
  return { status: "installer-opened", file, mode: extension.slice(1) };
};

const launchUpdateInstaller = async (file, name, { verified = true } = {}) => {
  lastUpdateFile = file;
  if (!verified) return manualUpdate(file, "unverified");
  const extension = path.extname(file).toLowerCase();
  const portable =
    Boolean(process.env.PORTABLE_EXECUTABLE_FILE) && /portable/i.test(name);
  if (portable) {
    shell.showItemInFolder(file);
    return { status: "downloaded", file, mode: "portable" };
  }
  if (process.platform === "win32" && extension === ".exe") {
    const child = spawn(file, [], { detached: true, stdio: "ignore" });
    child.unref();
    return { status: "installer-opened", file, mode: "installer" };
  }
  if (
    process.platform === "linux" &&
    (extension === ".rpm" || extension === ".deb")
  )
    return launchLinuxPackage(file, extension);
  if (process.platform === "linux" && extension === ".appimage") {
    await fs.chmod(file, 0o755);
    const child = spawn(file, [], { detached: true, stdio: "ignore" });
    child.unref();
    return { status: "installer-opened", file, mode: "appimage" };
  }
  if (
    process.platform === "darwin" &&
    [".dmg", ".pkg", ".zip"].includes(extension)
  ) {
    const error = await shell.openPath(file);
    if (!error)
      return {
        status: "installer-opened",
        file,
        mode:
          extension === ".dmg" ? "dmg" : extension === ".pkg" ? "pkg" : "zip",
      };
    return manualUpdate(file, "file");
  }
  const error = await shell.openPath(file);
  if (!error) return { status: "installer-opened", file, mode: "file" };
  return manualUpdate(file, "file");
};

const packagedChannel = () => {
  let manifestChannel = "";
  try {
    manifestChannel = require("./package.json").channel || "";
  } catch (error) {
    manifestChannel = "";
  }
  const value = String(
    process.env.DAFTAR_CHANNEL ||
      process.env.EXPO_PUBLIC_CHANNEL ||
      manifestChannel,
  ).toLowerCase();
  return value === "beta" || app.getVersion().includes("-beta")
    ? "beta"
    : "stable";
};

const registerIpc = () => {
  ipcMain.handle("desktop:app-info", (event) => {
    assertTrusted(event);
    return {
      version: app.getVersion(),
      channel: packagedChannel(),
      platform: process.platform,
      arch: process.arch,
      osVersion: os.release(),
      packaged: app.isPackaged,
      flatpak: Boolean(process.env.FLATPAK_ID),
      portable: Boolean(process.env.PORTABLE_EXECUTABLE_FILE),
      packageType: linuxPackageType(),
      encryptionAvailable: encryptionAvailable(),
    };
  });

  ipcMain.handle("desktop:open-external", async (event, url) => {
    assertTrusted(event);
    return openExternal(url);
  });

  ipcMain.handle("desktop:install-update", async (event, payload) => {
    assertTrusted(event);
    const url = String(payload?.url || "");
    const name = String(payload?.name || "update");
    const sha256 = String(payload?.sha256 || "");
    if (process.env.FLATPAK_ID) {
      await openExternal(url);
      return { status: "flatpak-release" };
    }
    const { file, verified } = await downloadUpdateAsset(url, name, sha256);
    lastUpdateFile = file;
    return launchUpdateInstaller(file, name, { verified });
  });

  ipcMain.handle("desktop:fetch-update-manifest", async (event, url) => {
    assertTrusted(event);
    if (!isAllowedUpdateUrl(url)) throw new Error("رابط التحديث غير صالح");
    const response = await net.fetch(String(url), { redirect: "follow" });
    if (!response.ok) return null;
    const size = Number(response.headers.get("content-length")) || 0;
    if (size > 2 * 1024 * 1024) return null;
    return await response.json();
  });

  ipcMain.handle("desktop:show-update-file", async (event) => {
    assertTrusted(event);
    if (lastUpdateFile) {
      try {
        await fs.access(lastUpdateFile);
        shell.showItemInFolder(lastUpdateFile);
        return true;
      } catch (error) {}
    }
    const error = await shell.openPath(app.getPath("downloads"));
    return !error;
  });

  ipcMain.handle("desktop:copy-text", (event, text) => {
    clipboard.writeText(String(text || ""));
    return true;
  });

  ipcMain.handle("desktop:notify", (event, payload) => {
    assertTrusted(event);
    if (!Notification.isSupported()) return false;
    const title = String(payload?.title || "دفتر الديون").slice(0, 120);
    const body = String(payload?.body || "").slice(0, 500);
    new Notification({ title, body }).show();
    return true;
  });

  ipcMain.handle("desktop:sync-start", async (event, payload) => {
    assertTrusted(event);
    if (syncController) {
      await syncController.stop();
      syncController = null;
    }
    syncController = await startSyncServer({
      code: payload?.code,
      envelope: payload?.envelope,
      deviceName: String(payload?.deviceName || "").slice(0, 80),
      appVersion: app.getVersion(),
      port: Math.max(0, Math.min(65535, Number(payload?.port) || 0)),
    });
    return syncController.info();
  });

  ipcMain.handle("desktop:sync-update", (event, payload) => {
    assertTrusted(event);
    if (!syncController) throw new Error("مزامنة الجهاز غير مفعّلة");
    return syncController.update({
      envelope: payload?.envelope,
      code: payload?.code,
    });
  });

  ipcMain.handle("desktop:sync-status", (event) => {
    assertTrusted(event);
    return syncController?.info() || null;
  });

  ipcMain.handle("desktop:sync-stop", async (event) => {
    assertTrusted(event);
    if (syncController) await syncController.stop();
    syncController = null;
    return true;
  });

  ipcMain.handle("desktop:pick-database", async (event) => {
    assertTrusted(event);
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "استيراد قاعدة بيانات دفتر الديون",
      properties: ["openFile"],
      filters: [
        { name: "SQLite", extensions: ["db", "sqlite", "sqlite3", "db3"] },
        { name: "كل الملفات", extensions: ["*"] },
      ],
    });
    if (result.canceled || !result.filePaths?.[0]) return null;
    return result.filePaths[0];
  });

  ipcMain.handle("desktop:read-database", async (event, filePath) => {
    assertTrusted(event);
    const resolved = path.resolve(String(filePath || ""));
    if (!/\.(db|sqlite|sqlite3|db3)$/i.test(resolved))
      throw new Error("ملف قاعدة البيانات غير مدعوم");
    const info = await fs.stat(resolved);
    if (!info.isFile() || info.size > MAX_DATABASE_BYTES)
      throw new Error("حجم ملف قاعدة البيانات غير مناسب");
    const data = await fs.readFile(resolved);
    return { name: path.basename(resolved), base64: data.toString("base64") };
  });

  ipcMain.handle("desktop:save-pdf", async (event, payload) => {
    assertTrusted(event);
    const html = String(payload?.html || "");
    if (!html.trim()) throw new Error("تقرير PDF فارغ");
    const suggested = path
      .basename(String(payload?.name || "report.pdf"))
      .replace(/[^\w.\-]+/g, "-");
    const fileName = /\.pdf$/i.test(suggested) ? suggested : `${suggested}.pdf`;
    const result = await dialog.showSaveDialog(mainWindow, {
      title: "حفظ تقرير PDF",
      defaultPath: path.join(app.getPath("downloads"), fileName),
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (result.canceled || !result.filePath) return null;
    const target = /\.pdf$/i.test(result.filePath)
      ? result.filePath
      : `${result.filePath}.pdf`;
    const pdfWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        spellcheck: false,
      },
    });
    const tempHtml = path.join(
      app.getPath("temp"),
      `daftar-report-${process.pid}-${Date.now()}.html`,
    );
    try {
      pdfWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      await fs.writeFile(tempHtml, html, "utf8");
      await pdfWindow.loadFile(tempHtml);
      const pdf = await pdfWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: "A4",
        margins: {
          marginType: "custom",
          top: 0.4,
          bottom: 0.4,
          left: 0.4,
          right: 0.4,
        },
      });
      await fs.writeFile(target, pdf);
      return target;
    } catch (error) {
      console.error("Failed to save PDF report", error);
      throw new Error("تعذّر إنشاء ملف PDF. أعد المحاولة أو صدّر تقريرًا شهريًا.");
    } finally {
      await fs.unlink(tempHtml).catch(() => {});
      if (!pdfWindow.isDestroyed()) pdfWindow.destroy();
    }
  });

  ipcMain.handle("secure-store:get", async (event, key) => {
    assertTrusted(event);
    const canonical = canonicalSecureKey(key);
    if (!SECURE_KEYS.has(canonical))
      throw new Error("Unsupported secure-store key");
    return readSecureValue(canonical);
  });

  ipcMain.handle("secure-store:set", async (event, key, value) => {
    assertTrusted(event);
    const canonical = canonicalSecureKey(key);
    if (!SECURE_KEYS.has(canonical))
      throw new Error("Unsupported secure-store key");
    await writeSecureValue(canonical, value);
    return true;
  });

  ipcMain.handle("secure-store:delete", async (event, key) => {
    assertTrusted(event);
    const canonical = canonicalSecureKey(key);
    if (!SECURE_KEYS.has(canonical))
      throw new Error("Unsupported secure-store key");
    await fs.rm(secureFile(canonical), { force: true });
    return true;
  });

  ipcMain.handle("desktop:dropbox-ready", (event) => {
    assertTrusted(event);
    dropboxReady = true;
    if (pendingDropboxUrl) {
      const url = pendingDropboxUrl;
      pendingDropboxUrl = null;
      event.sender.send("dropbox-auth-url", url);
    }
    return true;
  });
};

const createMenu = () => {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac
      ? [
          {
            label: desktopAppName(),
            submenu: [
              { role: "about", label: "حول التطبيق" },
              { type: "separator" },
              { role: "services", label: "الخدمات" },
              { type: "separator" },
              { role: "hide", label: "إخفاء" },
              { role: "hideOthers", label: "إخفاء الآخرين" },
              { role: "unhide", label: "إظهار الكل" },
              { type: "separator" },
              { role: "quit", label: "خروج" },
            ],
          },
        ]
      : []),
    {
      label: "ملف",
      submenu: [
        { role: "close", label: "إغلاق النافذة" },
        ...(isMac
          ? []
          : [{ type: "separator" }, { role: "quit", label: "خروج" }]),
      ],
    },
    {
      label: "تعديل",
      submenu: [
        { role: "undo", label: "تراجع" },
        { role: "redo", label: "إعادة" },
        { type: "separator" },
        { role: "cut", label: "قص" },
        { role: "copy", label: "نسخ" },
        { role: "paste", label: "لصق" },
        { role: "selectAll", label: "تحديد الكل" },
      ],
    },
    {
      label: "عرض",
      submenu: [
        { role: "reload", label: "إعادة تحميل" },
        ...(app.isPackaged
          ? []
          : [{ role: "toggleDevTools", label: "أدوات المطور" }]),
        { type: "separator" },
        { role: "resetZoom", label: "الحجم الأصلي" },
        { role: "zoomIn", label: "تكبير" },
        { role: "zoomOut", label: "تصغير" },
        { type: "separator" },
        { role: "togglefullscreen", label: "ملء الشاشة" },
      ],
    },
    ...(isMac
      ? [
          {
            label: "نافذة",
            submenu: [
              { role: "minimize", label: "تصغير" },
              { role: "zoom", label: "تكبير النافذة" },
              { type: "separator" },
              { role: "front", label: "إحضار الكل إلى الأمام" },
            ],
          },
        ]
      : []),
    {
      label: "مساعدة",
      submenu: [
        {
          label: "حول التطبيق",
          click: () => app.showAboutPanel(),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#f6f7f9",
    title: desktopAppName(),
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.webContents.on("page-title-updated", (event) => {
    event.preventDefault();
    mainWindow?.setTitle(desktopAppName());
  });
  mainWindow.on("closed", () => {
    syncController?.stop().catch(() => {});
    syncController = null;
    mainWindow = null;
  });
  mainWindow.webContents.on("did-start-loading", () => {
    syncController?.stop().catch(() => {});
    syncController = null;
    dropboxReady = false;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url).catch(() => {});
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url === APP_ORIGIN || url.startsWith(`${APP_ORIGIN}/`)) return;
    event.preventDefault();
    openExternal(url).catch(() => {});
  });
  mainWindow.webContents.on("will-attach-webview", (event) => {
    event.preventDefault();
  });

  dropboxReady = false;
  mainWindow.loadURL(`${APP_ORIGIN}/index.html`);
};

app.on("before-quit", () => {
  syncController?.stop().catch(() => {});
  syncController = null;
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, argv) => {
    deliverDropboxUrl(dropboxUrlFrom(argv));
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId("com.abdookrm.debtsledger");
    // Flatpak relies on the packaged .desktop MimeType; registering from inside
    // the sandbox would write an inaccessible /app path on the host.
    if (!process.env.FLATPAK_ID)
      app.setAsDefaultProtocolClient(DROPBOX_PROTOCOL);
    nativeTheme.themeSource = "light";
    app.setAboutPanelOptions({
      applicationName: desktopAppName(),
      applicationVersion: app.getVersion(),
      copyright: desktopAppName(),
    });
    const mediaAllowed = (contents, details) => {
      if (!isAppUrl(contents?.getURL?.() || "")) return false;
      const types = Array.isArray(details?.mediaTypes)
        ? details.mediaTypes
        : [];
      return !types.includes("audio");
    };
    session.defaultSession.setPermissionRequestHandler(
      (contents, permission, callback, details) => {
        callback(
          isAppUrl(contents?.getURL?.() || "") &&
            (permission === "printing" ||
              (permission === "media" && mediaAllowed(contents, details))),
        );
      },
    );
    session.defaultSession.setPermissionCheckHandler(
      (contents, permission, _origin, details) =>
        isAppUrl(contents?.getURL?.() || "") &&
        (permission === "printing" ||
          (permission === "media" && mediaAllowed(contents, details))),
    );
    registerAppProtocol();
    registerIpc();
    createMenu();
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
