import * as FileSystem from "expo-file-system/legacy";
import { Platform } from "react-native";
import {
  ERROR_LOG_SEPARATOR,
  buildErrorLogReport,
  countErrorLogEntries,
  formatErrorEntry,
  trimErrorLog,
} from "./error-log-core.js";
import { sendErrorLog } from "./telegram-worker.js";

const STORAGE_KEY = "daftar-al-duyun.error-log";
const FILE_NAME = "daftar-error-log.txt";

let memory = "";
let loadPromise = null;
let writeQueue = Promise.resolve();
let installed = false;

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
      memory = trimErrorLog(value);
      return memory;
    });
  return loadPromise;
};

export const logError = (error, context = "") => {
  const entry = formatErrorEntry(error, context);
  writeQueue = writeQueue
    .then(async () => {
      await ensureLoaded();
      memory = trimErrorLog(
        memory ? `${memory}${ERROR_LOG_SEPARATOR}${entry}` : entry,
      );
      await writeStored(memory);
    })
    .catch(() => {});
  return writeQueue;
};

export const readErrorLog = async () => {
  await writeQueue.catch(() => {});
  await ensureLoaded();
  return memory;
};

export const errorLogInfo = async () => {
  const text = await readErrorLog();
  return {
    text,
    count: countErrorLogEntries(text),
    bytes: text.length,
  };
};

export const clearErrorLog = async () => {
  await writeQueue.catch(() => {});
  memory = "";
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
  const text = await readErrorLog();
  if (!countErrorLogEntries(text)) throw new Error("لا توجد أخطاء مسجلة بعد.");
  const report = buildErrorLogReport({
    text,
    appVersion,
    platform,
    locale,
    device,
  });
  return sendErrorLog(workerUrl, report, { appVersion, platform, locale });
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
  const originalConsoleError = console.error;
  console.error = (...args) => {
    try {
      logError(args.map(argText).join(" "), "console.error");
    } catch (error) {}
    originalConsoleError(...args);
  };
  if (Platform.OS === "web") {
    globalThis.addEventListener?.("error", (event) => {
      logError(event.error || event.message, "window.error");
    });
    globalThis.addEventListener?.("unhandledrejection", (event) => {
      logError(event.reason, "unhandledrejection");
    });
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
