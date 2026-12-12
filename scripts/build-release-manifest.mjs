import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ARCH_TOKENS = [
  ["arm64", ["arm64-v8a", "arm64", "aarch64"]],
  ["armv7", ["armeabi-v7a", "armv7", "armhf"]],
  ["x64", ["x86_64", "x64", "amd64"]],
  ["x86", ["x86", "i386", "i686", "ia32"]],
];

const archFromName = (name) => {
  const value = String(name || "").toLowerCase();
  if (/universal/i.test(value)) return "universal";
  for (const [arch, tokens] of ARCH_TOKENS) {
    if (tokens.some((token) => value.includes(token))) return arch;
  }
  return "";
};

const classify = (name, channel) => {
  const value = String(name || "").toLowerCase();
  if (value === "release-manifest.json") return null;
  if (/\.(dmg|pkg|zip)$/.test(value)) return null;
  if (value.endsWith(".apk")) {
    return {
      platform: "android",
      arch: archFromName(value) || "universal",
      packageType: "apk",
      distribution: "android",
      environment: "android",
      channel,
    };
  }
  if (value.endsWith(".aab")) return null;
  if (value.endsWith(".exe")) {
    const portable = /portable/i.test(value);
    return {
      platform: "windows",
      arch: archFromName(value) || "x64",
      packageType: portable ? "portable" : "nsis",
      distribution: "electron",
      environment: portable ? "windows-portable" : "windows-setup",
      channel,
    };
  }
  if (value.endsWith(".appimage")) {
    return {
      platform: "linux",
      arch: archFromName(value) || "x64",
      packageType: "appimage",
      distribution: "electron",
      environment: "linux-appimage",
      channel,
    };
  }
  if (value.endsWith(".deb")) {
    return {
      platform: "linux",
      arch: archFromName(value) || "x64",
      packageType: "deb",
      distribution: "electron",
      environment: "linux-deb",
      channel,
    };
  }
  if (value.endsWith(".rpm")) {
    return {
      platform: "linux",
      arch: archFromName(value) || "x64",
      packageType: "rpm",
      distribution: "electron",
      environment: "linux-rpm",
      channel,
    };
  }
  if (value.endsWith(".flatpak")) {
    return {
      platform: "linux",
      arch: archFromName(value) || "x64",
      packageType: "flatpak",
      distribution: "flatpak",
      environment: "linux-flatpak",
      channel,
    };
  }
  return null;
};

export async function buildManifest({ dir, version, channel = "stable" }) {
  const normalizedChannel = channel === "beta" ? "beta" : "stable";
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const assets = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const info = classify(entry.name, normalizedChannel);
    if (!info) continue;
    const file = path.join(dir, entry.name);
    const data = await fs.readFile(file);
    assets.push({
      name: entry.name,
      ...info,
      size: data.length,
      sha256: createHash("sha256").update(data).digest("hex"),
    });
  }
  assets.sort(
    (left, right) =>
      left.platform.localeCompare(right.platform) ||
      left.packageType.localeCompare(right.packageType) ||
      left.arch.localeCompare(right.arch) ||
      left.name.localeCompare(right.name),
  );
  return {
    schema: 1,
    version: String(version || ""),
    channel: normalizedChannel,
    generatedAt: new Date().toISOString(),
    assets,
  };
}

const parseArgs = (argv) => {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--")) continue;
    args[key.slice(2)] = argv[index + 1];
    index += 1;
  }
  return args;
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  if (!args.dir || !args.version)
    throw new Error("Usage: build-release-manifest.mjs --dir <dir> --version <version> [--channel stable|beta] [--output file]");
  const manifest = await buildManifest({
    dir: args.dir,
    version: args.version,
    channel: args.channel || "stable",
  });
  const output = path.resolve(args.output || "release-manifest.json");
  await fs.writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`manifest: ${manifest.assets.length} assets -> ${output}`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
