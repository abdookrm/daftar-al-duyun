import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildManifest } from "./build-release-manifest.mjs";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "daftar-manifest-"));
try {
  const files = {
    "daftar-al-duyun-1.3.10-arm64-v8a.apk": "apk",
    "daftar-al-duyun-1.3.10-armeabi-v7a.apk": "apk32",
    "daftar-al-duyun-1.3.10-windows-x64-setup.exe": "setup",
    "daftar-al-duyun-1.3.10-windows-x64-portable.exe": "portable",
    "daftar-al-duyun-1.3.10-linux-x86_64.AppImage": "appimage",
    "daftar-al-duyun-1.3.10-linux-amd64.deb": "deb",
    "daftar-al-duyun-1.3.10-linux-x86_64.rpm": "rpm",
    "daftar-al-duyun-1.3.10.flatpak": "flatpak",
    "daftar-al-duyun-1.3.10-macos-arm64.dmg": "macos",
    "daftar-al-duyun-1.3.10.aab": "aab",
    "release-manifest.json": "manifest",
  };
  for (const [name, content] of Object.entries(files))
    await fs.writeFile(path.join(dir, name), content);

  const manifest = await buildManifest({
    dir,
    version: "1.3.10",
    channel: "beta",
  });
  assert.equal(manifest.version, "1.3.10");
  assert.equal(manifest.channel, "beta");
  assert.equal(manifest.assets.length, 8);
  assert.equal(
    manifest.assets.find((asset) => asset.name.endsWith(".dmg")),
    undefined,
  );
  assert.equal(
    manifest.assets.find((asset) => asset.name.endsWith(".aab")),
    undefined,
  );
  const apk = manifest.assets.find((asset) => asset.name.includes("arm64-v8a"));
  assert.equal(apk.platform, "android");
  assert.equal(apk.arch, "arm64");
  assert.equal(apk.packageType, "apk");
  assert.equal(apk.channel, "beta");
  assert.equal(apk.size, 3);
  assert.equal(
    apk.sha256,
    createHash("sha256").update("apk").digest("hex"),
  );
  const portable = manifest.assets.find((asset) =>
    asset.name.includes("portable"),
  );
  assert.equal(portable.packageType, "portable");
  assert.equal(portable.environment, "windows-portable");
  const flatpak = manifest.assets.find((asset) =>
    asset.name.endsWith(".flatpak"),
  );
  assert.equal(flatpak.distribution, "flatpak");
  console.log("ok - release manifest classifies assets and hashes them");
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}
