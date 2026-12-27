import Constants from "expo-constants";
import * as Device from "expo-device";
import { Dimensions, I18nManager, Platform } from "react-native";
import {
  BUILD_ARCH,
  BUILD_CHANNEL,
  BUILD_DISTRIBUTION,
  BUILD_ID,
  BUILD_PACKAGE_TYPE,
  STORAGE_NAMESPACE,
} from "./build-info.js";
import { TRACE_LIMIT, redactText, sanitizeDeep } from "./diagnostics-core.js";

// Breadcrumbs are cheap in-memory facts recorded while an operation runs. They
// are attached to the next logged error so the report shows what led to it.
const trace = [];

let contextProvider = null;

export const setDiagnosticsContext = (provider) => {
  contextProvider = typeof provider === "function" ? provider : null;
};

export const clearTrace = () => {
  trace.length = 0;
};

export const traceStep = (step, data = null) => {
  const entry = { step: redactText(step, 60), t: Date.now() };
  const clean = sanitizeDeep(data);
  if (clean && Object.keys(clean).length) entry.data = clean;
  trace.push(entry);
  if (trace.length > TRACE_LIMIT) trace.splice(0, trace.length - TRACE_LIMIT);
  return entry;
};

export const traceSnapshot = () =>
  trace.slice(-TRACE_LIMIT).map((item) => ({
    step: item.step,
    t: item.t,
    data: item.data,
  }));

const screenSize = () => {
  try {
    const window = Dimensions.get("window");
    const width = Math.round(Number(window.width) || 0);
    const height = Math.round(Number(window.height) || 0);
    const scale = Number(window.scale) || 1;
    return {
      screen: `${width}x${height}@${scale}`,
      fontScale: Math.round((Number(window.fontScale) || 1) * 100) / 100,
    };
  } catch (error) {
    return {};
  }
};

const runtimeContext = () => {
  const snapshot = contextProvider
    ? (() => {
        try {
          return sanitizeDeep(contextProvider());
        } catch (error) {
          return { contextError: redactText(error?.message || error, 200) };
        }
      })()
    : null;
  return {
    platform: Platform.OS,
    osVersion: String(Platform.Version ?? ""),
    arch: BUILD_ARCH || Device.supportedAbis?.[0] || "",
    model: [Device.manufacturer, Device.modelName]
      .filter(Boolean)
      .join(" ")
      .trim(),
    isDevice: Boolean(Device.isDevice),
    appVersion:
      Constants.expoConfig?.version ||
      Constants.expoConfig?.extra?.releaseTag ||
      "",
    nativeBuild:
      Constants.expoConfig?.android?.versionCode ||
      Constants.expoConfig?.ios?.buildNumber ||
      "",
    buildId: BUILD_ID,
    channel: BUILD_CHANNEL,
    packageType: BUILD_PACKAGE_TYPE,
    distribution: BUILD_DISTRIBUTION || (Platform.OS === "web" ? "web" : ""),
    dir: I18nManager.isRTL ? "rtl" : "ltr",
    namespace: STORAGE_NAMESPACE,
    ...screenSize(),
    ...(snapshot || {}),
  };
};

export const diagnosticsEnvironment = () => {
  try {
    return sanitizeDeep(runtimeContext()) || {};
  } catch (error) {
    return { contextError: redactText(error?.message || error, 200) };
  }
};
