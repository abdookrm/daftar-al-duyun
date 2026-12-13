import assert from "node:assert/strict";
import {
  isNewerVersion,
  normalizeArch,
  normalizePlatform,
  selectReleaseAssets,
} from "../src/update-core.js";

const asset = (name) => ({
  name,
  browser_download_url: `https://example.test/${name}`,
  size: 100,
});

const release = {
  tag_name: "1.4.0",
  assets: [
    asset("daftar-al-duyun-1.4.0-arm64-v8a.apk"),
    asset("daftar-al-duyun-1.4.0-armeabi-v7a.apk"),
    asset("daftar-al-duyun-1.4.0-x86.apk"),
    asset("daftar-al-duyun-1.4.0-x86_64.apk"),
    asset("daftar-al-duyun-1.4.0-linux-amd64.deb"),
    asset("daftar-al-duyun-1.4.0-linux-x86_64.AppImage"),
    asset("daftar-al-duyun-1.4.0-linux-x86_64.rpm"),
    asset("daftar-al-duyun-1.4.0-windows-x64-portable.exe"),
    asset("daftar-al-duyun-1.4.0-windows-x64-setup.exe"),
    asset("daftar-al-duyun-1.4.0.flatpak"),
  ],
};

assert.equal(isNewerVersion("1.4.0", "1.3.0"), true);
assert.equal(isNewerVersion("1.3.0", "1.3.0"), false);
assert.equal(isNewerVersion("1.3.1", "1.3.0"), true);
assert.equal(isNewerVersion("1.2.9", "1.3.0"), false);
assert.equal(isNewerVersion("v2", "1.3.0"), false);
assert.equal(isNewerVersion("1.3.0", "v1"), true);
assert.equal(isNewerVersion("1.3.10-beta.2", "1.3.10-beta.1"), true);
assert.equal(isNewerVersion("1.3.10-beta.1", "1.3.10-beta.1"), false);
assert.equal(isNewerVersion("1.3.10", "1.3.10-beta.2"), true);
assert.equal(isNewerVersion("1.3.10-beta.2", "1.3.10"), false);
assert.equal(isNewerVersion("1.3.10-beta.10", "1.3.10-beta.2"), true);
assert.equal(normalizePlatform("win32"), "windows");
assert.equal(normalizePlatform("darwin"), "macos");
assert.equal(normalizeArch("arm64-v8a"), "arm64");
assert.equal(normalizeArch("aarch64"), "arm64");
assert.equal(normalizeArch("armeabi-v7a"), "armv7");
assert.equal(normalizeArch("x86_64"), "x64");
assert.equal(normalizeArch("amd64"), "x64");
assert.equal(normalizeArch("x86"), "x86");

const android = selectReleaseAssets(release, {
  platform: "android",
  arch: "arm64-v8a",
  supportedArchitectures: ["arm64-v8a", "armeabi-v7a"],
});
assert.match(android.recommended.name, /arm64-v8a\.apk$/);
assert.equal(android.alternatives.length, 3);

const android32 = selectReleaseAssets(release, {
  platform: "android",
  supportedArchitectures: ["armeabi-v7a"],
});
assert.match(android32.recommended.name, /armeabi-v7a\.apk$/);

const androidX64 = selectReleaseAssets(release, {
  platform: "android",
  arch: "x86_64",
});
assert.match(androidX64.recommended.name, /x86_64\.apk$/);

const androidUnknown = selectReleaseAssets(release, { platform: "android" });
assert.match(androidUnknown.recommended.name, /arm64-v8a\.apk$/);

const windows = selectReleaseAssets(release, { platform: "windows", arch: "x64" });
assert.match(windows.recommended.name, /setup\.exe$/);
assert.equal(windows.alternatives.length, 1);

const windowsPortable = selectReleaseAssets(release, {
  platform: "windows",
  arch: "x64",
  portable: true,
});
assert.match(windowsPortable.recommended.name, /portable\.exe$/);

const linux = selectReleaseAssets(release, { platform: "linux", arch: "x64" });
assert.match(linux.recommended.name, /\.AppImage$/);
assert.equal(linux.alternatives.length, 3);

const flatpak = selectReleaseAssets(release, {
  platform: "linux",
  arch: "x64",
  flatpak: true,
});
assert.match(flatpak.recommended.name, /\.flatpak$/);

const deb = selectReleaseAssets(release, {
  platform: "linux",
  arch: "x64",
  packageType: "deb",
});
assert.match(deb.recommended.name, /\.deb$/);

const rpm = selectReleaseAssets(release, {
  platform: "linux",
  arch: "x64",
  packageType: "rpm",
});
assert.match(rpm.recommended.name, /\.rpm$/);

const rpmAmd64 = selectReleaseAssets(
  {
    assets: [
      asset("daftar-al-duyun-1.4.0-linux-amd64.rpm"),
      asset("daftar-al-duyun-1.4.0-linux-x86_64.AppImage"),
    ],
  },
  { platform: "linux", arch: "amd64", packageType: "rpm" },
);
assert.match(rpmAmd64.recommended.name, /\.rpm$/);

const web = selectReleaseAssets(release, { platform: "web" });
assert.equal(web.recommended, null);

const mac = selectReleaseAssets(
  { assets: [asset("daftar-al-duyun-1.4.0-macos-arm64.dmg")] },
  { platform: "macos", arch: "arm64" },
);
assert.match(mac.recommended.name, /\.dmg$/);


const manifest = {
  schema: 1,
  version: "1.4.0",
  channel: "beta",
  assets: [
    {
      name: "daftar-al-duyun-1.4.0-arm64-v8a.apk",
      platform: "android",
      arch: "arm64",
      packageType: "apk",
      distribution: "android",
      channel: "beta",
      sha256: "a".repeat(64),
    },
    {
      name: "daftar-al-duyun-1.4.0-linux-x86_64.AppImage",
      platform: "linux",
      arch: "x64",
      packageType: "appimage",
      distribution: "electron",
      channel: "beta",
      sha256: "b".repeat(64),
    },
    {
      name: "daftar-al-duyun-1.4.0-linux-x86_64.rpm",
      platform: "linux",
      arch: "x64",
      packageType: "rpm",
      distribution: "electron",
      channel: "beta",
      sha256: "c".repeat(64),
    },
  ],
};
const manifestAndroid = selectReleaseAssets(
  release,
  { platform: "android", arch: "arm64-v8a", channel: "beta" },
  manifest,
);
assert.equal(manifestAndroid.selectionSource, "manifest");
assert.equal(manifestAndroid.recommended.sha256, "a".repeat(64));
assert.equal(manifestAndroid.manifestVersion, "1.4.0");
const manifestLinux = selectReleaseAssets(
  release,
  { platform: "linux", arch: "x64", channel: "beta", packageType: "appimage" },
  manifest,
);
assert.equal(manifestLinux.selectionSource, "manifest");
assert.match(manifestLinux.recommended.name, /AppImage$/);
const manifestStableFallback = selectReleaseAssets(
  release,
  { platform: "android", arch: "arm64-v8a", channel: "stable" },
  manifest,
);
assert.equal(manifestStableFallback.selectionSource, "filename");
assert.equal(manifestStableFallback.recommended.sha256, "a".repeat(64));

const manifestStableRpm = selectReleaseAssets(
  release,
  {
    platform: "linux",
    arch: "x64",
    packageType: "rpm",
    channel: "stable",
  },
  manifest,
);
assert.equal(manifestStableRpm.selectionSource, "filename");
assert.match(manifestStableRpm.recommended.name, /\.rpm$/);
assert.equal(manifestStableRpm.recommended.sha256, "c".repeat(64));

console.log("ok - update versions, device platforms, and release asset matching");
