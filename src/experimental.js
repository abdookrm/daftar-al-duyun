const desktop = globalThis?.daftarDesktop;
const buildFlag =
  String(process.env.EXPO_PUBLIC_EXPERIMENTAL_MACOS || "").trim() === "1";
const macDesktop = Boolean(
  desktop?.isDesktop && String(desktop.platform || "").toLowerCase() === "darwin",
);

export const isExperimentalMac = macDesktop && buildFlag;

export const EXPERIMENTAL_MACOS_DISABLED = Object.freeze({
  dropbox: true,
  lanSync: true,
  qrCamera: true,
  notifications: true,
  autoUpdate: true,
});

export const isExperimentalMacFeatureDisabled = (feature) =>
  isExperimentalMac && Boolean(EXPERIMENTAL_MACOS_DISABLED[feature]);

export const EXPERIMENTAL_MACOS_FEATURES = [
  "Dropbox",
  "مزامنة الأجهزة",
  "مسح QR بالكاميرا",
  "الإشعارات",
  "التحديث التلقائي",
];
