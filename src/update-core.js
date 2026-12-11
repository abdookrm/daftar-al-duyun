const PLATFORM_ALIASES = {
  win32: "windows",
  windows: "windows",
  linux: "linux",
  darwin: "macos",
  macos: "macos",
  mac: "macos",
  android: "android",
  ios: "ios",
  web: "web",
};

const ARCH_TOKENS = [
  ["arm64", ["arm64-v8a", "arm64", "aarch64"]],
  ["armv7", ["armeabi-v7a", "armv7", "armhf"]],
  ["x64", ["x86_64", "x64", "amd64"]],
  ["x86", ["x86", "i386", "i686", "ia32"]],
];

const versionNumber = (tag) => {
  const match = String(tag || "").match(/(\d+(?:\.\d+)*)/);
  return match ? match[1].split(".").map(Number) : [];
};

export const isNewerVersion = (candidate, current) => {
  const candidateLegacy = /^v\d+$/i.test(String(candidate || ""));
  const currentLegacy = /^v\d+$/i.test(String(current || ""));
  if (currentLegacy && !candidateLegacy) return true;
  if (!currentLegacy && candidateLegacy) return false;
  const a = versionNumber(candidate);
  const b = versionNumber(current);
  if (!a.length || !b.length) return String(candidate) !== String(current);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const left = a[i] || 0;
    const right = b[i] || 0;
    if (left !== right) return left > right;
  }
  return false;
};

export const normalizePlatform = (value) => {
  const key = String(value || "").toLowerCase();
  return PLATFORM_ALIASES[key] || key;
};

export const normalizeArch = (value) => {
  const key = String(value || "").toLowerCase();
  for (const [arch, tokens] of ARCH_TOKENS) {
    if (tokens.includes(key)) return arch;
  }
  if (/arm64|aarch64/.test(key)) return "arm64";
  if (/armv7|armhf|armeabi/.test(key)) return "armv7";
  if (/x86_64|amd64|x64/.test(key)) return "x64";
  if (/x86|i386|i686|ia32/.test(key)) return "x86";
  return "";
};

const archOfAsset = (name) => {
  const value = String(name || "").toLowerCase();
  for (const [arch, tokens] of ARCH_TOKENS) {
    if (tokens.some((token) => value.includes(token))) return arch;
  }
  return "";
};

const assetInfo = (asset) => ({
  name: asset.name,
  url: asset.browser_download_url,
  size: Number(asset.size) || 0,
  format: String(asset.name || "").split(".").pop().toLowerCase(),
});

const rankByArch = (assets, device) => {
  const supported = [
    ...(Array.isArray(device.supportedArchitectures)
      ? device.supportedArchitectures
      : []),
    device.arch,
  ]
    .map(normalizeArch)
    .filter(Boolean);
  const priority = supported.length
    ? [...new Set(supported)]
    : ["arm64", "armv7", "x64", "x86"];
  return assets
    .map((asset) => {
      const arch = archOfAsset(asset.name);
      const index = arch ? priority.indexOf(arch) : -1;
      const score = arch ? (index >= 0 ? 100 - index * 10 : 0) : 10;
      return { asset, arch, score };
    })
    .sort((left, right) => right.score - left.score);
};

const pickAndroid = (assets, device) => {
  const apks = assets.filter((asset) => asset.name.toLowerCase().endsWith(".apk"));
  const ranked = rankByArch(apks, device).filter((item) => item.score > 0);
  const best = ranked[0]?.asset || null;
  return {
    recommended: best,
    alternatives: apks.filter((asset) => asset !== best),
  };
};

const pickWindows = (assets, device) => {
  const exes = assets.filter((asset) => asset.name.toLowerCase().endsWith(".exe"));
  const arch = normalizeArch(device.arch);
  const compatible = exes.filter((asset) => {
    const assetArch = archOfAsset(asset.name);
    return !assetArch || !arch || assetArch === arch;
  });
  const pool = compatible.length ? compatible : exes;
  const portable = pool.find((asset) => /portable/i.test(asset.name));
  const setup = pool.find((asset) => /setup|install/i.test(asset.name));
  const best = device.portable ? portable || setup : setup || portable || pool[0];
  return {
    recommended: best || null,
    alternatives: pool.filter((asset) => asset !== best),
  };
};

const pickLinux = (assets, device) => {
  const formats = [".flatpak", ".appimage", ".deb", ".rpm"];
  const candidates = assets.filter((asset) =>
    formats.some((ext) => asset.name.toLowerCase().endsWith(ext)),
  );
  const arch = normalizeArch(device.arch);
  const compatible = candidates.filter((asset) => {
    const assetArch = archOfAsset(asset.name);
    return !assetArch || !arch || assetArch === arch;
  });
  const pool = compatible.length ? compatible : candidates;
  const packageType = String(device.packageType || "").toLowerCase();
  const preferred = device.flatpak
    ? [".flatpak", ".appimage", ".deb", ".rpm"]
    : packageType
      ? [`.${packageType}`, ".appimage", ".deb", ".rpm", ".flatpak"]
      : [".appimage", ".deb", ".rpm", ".flatpak"];
  const best =
    preferred
      .map((ext) => pool.find((asset) => asset.name.toLowerCase().endsWith(ext)))
      .find(Boolean) || pool[0];
  return {
    recommended: best || null,
    alternatives: pool.filter((asset) => asset !== best),
  };
};

export const selectReleaseAssets = (release, device = {}) => {
  const assets = (release?.assets || []).map(assetInfo);
  const platform = normalizePlatform(device.platform);
  if (!assets.length) return { platform, recommended: null, alternatives: [] };
  if (platform === "android") return { platform, ...pickAndroid(assets, device) };
  if (platform === "windows") return { platform, ...pickWindows(assets, device) };
  if (platform === "linux") return { platform, ...pickLinux(assets, device) };
  if (platform === "macos") {
    const best = assets.find((asset) => /\.(dmg|pkg|zip)$/i.test(asset.name));
    return {
      platform,
      recommended: best || null,
      alternatives: best
        ? assets.filter((asset) => asset !== best)
        : [],
    };
  }
  return { platform, recommended: null, alternatives: [] };
};
