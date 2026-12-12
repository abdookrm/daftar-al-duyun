const env = (value) => String(value || "").trim();

const channel = env(process.env.EXPO_PUBLIC_CHANNEL).toLowerCase();

export const BUILD_CHANNEL = channel === "beta" ? "beta" : "stable";
export const IS_BETA = BUILD_CHANNEL === "beta";
export const BUILD_ID = env(process.env.EXPO_PUBLIC_BUILD_ID);
export const BUILD_PLATFORM = env(process.env.EXPO_PUBLIC_BUILD_PLATFORM);
export const BUILD_ARCH = env(process.env.EXPO_PUBLIC_BUILD_ARCH);
export const BUILD_PACKAGE_TYPE = env(
  process.env.EXPO_PUBLIC_BUILD_PACKAGE_TYPE,
);
export const BUILD_DISTRIBUTION = env(
  process.env.EXPO_PUBLIC_BUILD_DISTRIBUTION,
);

// Beta releases share production storage by design. Beta isolation made field
// testing harder than the risk it removed for this pre-release stage.
export const STORAGE_NAMESPACE = "daftar-al-duyun";

export const storageName = (name) => String(name || "");

export const scopedKey = (key) => String(key || "");

export const buildIdentity = (extra = {}) => ({
  ...extra,
  schema: 1,
  channel: BUILD_CHANNEL,
  buildId: BUILD_ID || extra.buildId || "",
  platform: BUILD_PLATFORM || extra.platform || "",
  arch: BUILD_ARCH || extra.arch || "",
  packageType: BUILD_PACKAGE_TYPE || extra.packageType || "",
  distribution: BUILD_DISTRIBUTION || extra.distribution || "",
  identitySource: BUILD_ID ? "manifest" : "runtime",
});
