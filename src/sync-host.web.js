import { isExperimentalMacFeatureDisabled } from "./experimental";

const desktopBridge = () =>
  typeof globalThis !== "undefined" && globalThis.daftarDesktop?.syncStart
    ? globalThis.daftarDesktop
    : null;

export const canHostSync = () =>
  !isExperimentalMacFeatureDisabled("lanSync") && Boolean(desktopBridge());

export const startSyncHost = async (payload) => {
  if (isExperimentalMacFeatureDisabled("lanSync"))
    throw new Error("مزامنة الأجهزة معطلة في النسخة التجريبية لنظام macOS.");
  const bridge = desktopBridge();
  if (!bridge) throw new Error("بدء الاستقبال متاح في تطبيق سطح المكتب أو Android.");
  let info;
  try {
    info = await bridge.syncStart(payload);
  } catch (error) {
    if (!payload?.port) throw error;
    info = await bridge.syncStart({ ...payload, port: 0 });
  }
  return {
    host: String(info.host || ""),
    port: Number(info.port) || 0,
    code: String(info.code || payload.code || ""),
    info: () => info,
    update: async ({ envelope }) => bridge.syncUpdate({ envelope }),
    stop: () => bridge.syncStop(),
  };
};
