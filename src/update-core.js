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

const versionInfo = (tag) => {
  const match = String(tag || "").match(
    /(\d+(?:\.\d+)*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?/,
  );
  return {
    numbers: match ? match[1].split(".").map(Number) : [],
    prerelease: match?.[2] || "",
  };
};

const comparePrerelease = (left, right) => {
  if (!left && !right) return 0;
  if (!left) return 1;
  if (!right) return -1;
  const a = left.split(".");
  const b = right.split(".");
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if (a[i] === undefined) return -1;
    if (b[i] === undefined) return 1;
    const aNumber = /^\d+$/.test(a[i]);
    const bNumber = /^\d+$/.test(b[i]);
    if (aNumber && bNumber) {
      const difference = Number(a[i]) - Number(b[i]);
      if (difference) return difference > 0 ? 1 : -1;
      continue;
    }
    if (aNumber !== bNumber) return aNumber ? -1 : 1;
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
};

export const isNewerVersion = (candidate, current) => {
  const candidateLegacy = /^v\d+$/i.test(String(candidate || ""));
  const currentLegacy = /^v\d+$/i.test(String(current || ""));
  if (currentLegacy && !candidateLegacy) return true;
  if (!currentLegacy && candidateLegacy) return false;
  const a = versionInfo(candidate);
  const b = versionInfo(current);
  if (!a.numbers.length || !b.numbers.length)
    return String(candidate) !== String(current);
  for (let i = 0; i < Math.max(a.numbers.length, b.numbers.length); i += 1) {
    const left = a.numbers[i] || 0;
    const right = b.numbers[i] || 0;
    if (left !== right) return left > right;
  }
  return comparePrerelease(a.prerelease, b.prerelease) > 0;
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

const assetInfo = (asset, manifest = null) => {
  const entry = (manifest?.assets || []).find(
    (item) => item?.name === asset.name,
  );
  return {
    name: asset.name,
    url: asset.browser_download_url,
    size: Number(asset.size) || 0,
    format: String(asset.name || "").split(".").pop().toLowerCase(),
    sha256: String(entry?.sha256 || "").trim().toLowerCase(),
  };
};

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

const pickMac = (assets, device) => {
  const candidates = assets.filter((asset) =>
    /\.(dmg|pkg|zip)$/i.test(asset.name),
  );
  const arch = normalizeArch(device.arch);
  const compatible = candidates.filter((asset) => {
    const assetArch = archOfAsset(asset.name);
    return !assetArch || !arch || assetArch === arch;
  });
  const pool = compatible.length ? compatible : candidates;
  const best =
    pool.find((asset) => asset.name.toLowerCase().endsWith(".dmg")) ||
    pool.find((asset) => asset.name.toLowerCase().endsWith(".pkg")) ||
    pool.find((asset) => asset.name.toLowerCase().endsWith(".zip")) ||
    pool[0];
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


const manifestAssetInfo = (entry, assets) => {
  const source = (assets || []).find((asset) => asset.name === entry?.name);
  if (!source) return null;
  return {
    ...source,
    ...entry,
    url: source.url,
    size: Number(entry?.size) || Number(source.size) || 0,
  };
};

const manifestScore = (asset, device) => {
  const channel = device.channel === "beta" ? "beta" : "stable";
  const arch = normalizeArch(device.arch);
  const assetArch = normalizeArch(asset.arch) || archOfAsset(asset.name);
  const packageType = String(device.packageType || "").toLowerCase();
  const distribution = String(device.distribution || "").toLowerCase();
  let score = 0;
  if (channel && asset.channel)
    score += asset.channel === channel ? 20 : -1000;
  if (arch && assetArch) score += assetArch === arch ? 100 : -100;
  if (packageType && asset.packageType)
    score +=
      String(asset.packageType).toLowerCase() === packageType ? 40 : -40;
  if (distribution && asset.distribution)
    score +=
      String(asset.distribution).toLowerCase() === distribution ? 25 : -25;
  return score;
};

const pickFromManifest = (assets, device, manifest) => {
  const platform = normalizePlatform(device.platform);
  if (platform === "web") return null;
  const channel = device.channel === "beta" ? "beta" : "stable";
  const candidates = (manifest?.assets || [])
    .map((entry) => manifestAssetInfo(entry, assets))
    .filter(Boolean)
    .filter((asset) => normalizePlatform(asset.platform) === platform)
    .filter((asset) => !asset.channel || asset.channel === channel);
  if (!candidates.length) return null;
  const ranked = candidates
    .map((asset) => ({ asset, score: manifestScore(asset, device) }))
    .sort((left, right) => right.score - left.score);
  const best = ranked[0]?.asset || null;
  if (!best) return null;
  return {
    recommended: best,
    alternatives: candidates.filter((asset) => asset !== best),
    selectionSource: "manifest",
    manifestVersion: manifest.version || "",
  };
};

export const selectReleaseAssets = (release, device = {}, manifest = null) => {
  const assets = (release?.assets || []).map((asset) =>
    assetInfo(asset, manifest),
  );
  const platform = normalizePlatform(device.platform);
  if (!assets.length) return { platform, recommended: null, alternatives: [] };
  const fromManifest = pickFromManifest(assets, device, manifest || release?.manifest);
  if (fromManifest) return { platform, ...fromManifest };
  const fallback = { selectionSource: "filename" };
  if (platform === "android")
    return { platform, ...pickAndroid(assets, device), ...fallback };
  if (platform === "windows")
    return { platform, ...pickWindows(assets, device), ...fallback };
  if (platform === "linux")
    return { platform, ...pickLinux(assets, device), ...fallback };
  if (platform === "macos")
    return { platform, ...pickMac(assets, device), ...fallback };
  return { platform, recommended: null, alternatives: [], ...fallback };
};
