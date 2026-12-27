import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import {
  DIAGNOSTICS_VERSION,
  buildDiagnosticReport,
  createEntry,
  migrateStoredLog,
  entryLine,
  parseEntries,
  rotateLog,
} from "./diagnostics-core.js";
import {
  clearTrace,
  diagnosticsEnvironment,
  traceSnapshot,
  traceStep,
} from "./diagnostics.js";
import { sendErrorLog } from "./telegram-worker.js";

const STORAGE_KEY = "daftar-al-duyun.error-log";
const FILE_NAME = "daftar-error-log.txt";

let memory = "";
let loadPromise = null;
let writeQueue = Promise.resolve();
let installed = false;
let environmentQueued = false;

const fileUri = () => {
  const dir = FileSystem.documentDirectory || FileSystem.cacheDirectory || "";
  return dir ? `${dir}${FILE_NAME}` : "";
};

const readStored = async () => {
  if (Platform.OS === "web" && globalThis.localStorage) {
    try {
      return String(globalThis.localStorage.getItem(STORAGE_KEY) || "");
    } catch (error) {
      return "";
    }
  }
  const uri = fileUri();
  if (!uri) return "";
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) return "";
    return await FileSystem.readAsStringAsync(uri);
  } catch (error) {
    return "";
  }
};

const writeStored = async (value) => {
  if (Platform.OS === "web" && globalThis.localStorage) {
    try {
      globalThis.localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {}
    return;
  }
  const uri = fileUri();
  if (!uri) return;
  await FileSystem.writeAsStringAsync(uri, value);
};

const ensureLoaded = () => {
  if (!loadPromise)
    loadPromise = readStored().then((value) => {
      memory = rotateLog(migrateStoredLog(value));
      return memory;
    });
  return loadPromise;
};

const appendLine = (line) => {
  writeQueue = writeQueue
    .then(async () => {
      await ensureLoaded();
      memory = rotateLog(memory ? `${memory}\n${line}` : line);
      await writeStored(memory);
    })
    .catch(() => {});
  return writeQueue;
};

// One environment record per session keeps the file self-describing even when
// the phone is offline and the log is copied later.
const queueEnvironment = () => {
  if (environmentQueued) return;
  environmentQueued = true;
  appendLine(
    entryLine({
      v: DIAGNOSTICS_VERSION,
      kind: "env",
      t: new Date().toISOString(),
      env: diagnosticsEnvironment(),
    }),
  );
};

export const logError = (error, context = "") => {
  queueEnvironment();
  const snapshot = traceSnapshot();
  clearTrace();
  const entry = createEntry({ error, op: context, trace: snapshot });
  return appendLine(entryLine(entry));
};

export const noteStep = (step, data) => traceStep(step, data);

export const readErrorLog = async () => {
  await writeQueue.catch(() => {});
  await ensureLoaded();
  return memory;
};

export const errorLogInfo = async ({
  appVersion = "",
  platform = Platform.OS,
  locale = "",
  device = "",
} = {}) => {
  const text = await readErrorLog();
  const report = buildDiagnosticReport({
    text,
    environment: diagnosticsEnvironment(),
    appVersion,
    platform,
    locale,
    device,
  });
  return {
    text: report,
    raw: text,
    count: parseEntries(text).filter((entry) => entry.kind !== "env").length,
    bytes: text.length,
  };
};

export const clearErrorLog = async () => {
  await writeQueue.catch(() => {});
  memory = "";
  loadPromise = Promise.resolve("");
  environmentQueued = false;
  clearTrace();
  await writeStored("");
  return true;
};

export const sendStoredErrorLog = async ({
  workerUrl = "",
  appVersion = "",
  platform = Platform.OS,
  locale = "ar",
  device = "",
} = {}) => {
  const info = await errorLogInfo({ appVersion, platform, locale, device });
  if (!info.count) throw new Error("لا توجد أخطاء مسجلة بعد.");
  return sendErrorLog(workerUrl, info.text, { appVersion, platform, locale });
};

const argText = (value) => {
  if (value instanceof Error) return `${value.message}\n${value.stack || ""}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch (error) {
    return String(value);
  }
};

export const installErrorLogging = () => {
  if (installed) return;
  installed = true;
  queueEnvironment();
  traceStep("app.start");
  const originalConsoleError = console.error;
  let logging = false;
  console.error = (...args) => {
    if (!logging) {
      logging = true;
      try {
        const error = args.find((arg) => arg instanceof Error);
        logError(error || args.map(argText).join(" "), "console.error");
      } catch (failure) {
      } finally {
        logging = false;
      }
    }
    originalConsoleError(...args);
  };
  if (Platform.OS === "web") {
    globalThis.addEventListener?.("error", (event) => {
      logError(event.error || event.message, "window.error");
    });
    globalThis.addEventListener?.("unhandledrejection", (event) => {
      logError(event.reason, "unhandledrejection");
    });
    globalThis.addEventListener?.("offline", () => traceStep("net.offline"));
    globalThis.addEventListener?.("online", () => traceStep("net.online"));
    return;
  }
  if (globalThis.ErrorUtils?.setGlobalHandler) {
    const previous = globalThis.ErrorUtils.getGlobalHandler?.();
    globalThis.ErrorUtils.setGlobalHandler((error, isFatal) => {
      logError(error, isFatal ? "fatal" : "unhandled");
      previous?.(error, isFatal);
    });
  }
};
