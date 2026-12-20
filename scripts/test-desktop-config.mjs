import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const app = JSON.parse(read("app.json")).expo;
const pkg = JSON.parse(read("desktop/electron/package.json"));
const rootPkg = JSON.parse(read("package.json"));
const main = read("desktop/electron/main.js");
const preload = read("desktop/electron/preload.js");
const lock = read("src/lock.js");
const copyCode = read("src/ui/CopyCode.js");
const workflow = read(".github/workflows/desktop-release.yml");

assert.match(app.version, /^\d+\.\d+\.\d+$/);
assert.equal(pkg.version, app.version);
assert.equal(pkg.channel, "stable");
assert.equal(pkg.main, "main.js");
assert.ok(fs.existsSync("desktop/electron/main.js"));
assert.ok(fs.existsSync("desktop/electron/preload.js"));
assert.ok(fs.existsSync("desktop/electron/sync-server.js"));
assert.ok(pkg.build.files.includes("sync-server.js"));
assert.ok(fs.existsSync("desktop/electron/build/icon.png"));
assert.ok(fs.existsSync("desktop/electron/build/icon.ico"));
assert.ok(pkg.build.files.includes("web/**/*"));
assert.equal(pkg.build.compression, "maximum");
assert.deepEqual(pkg.build.electronLanguages, ["ar", "en-US", "en-GB"]);
assert.deepEqual(pkg.build.linux.target, ["AppImage", "deb", "rpm"]);
assert.deepEqual(
  pkg.build.win.target.map((entry) => entry.target),
  ["nsis", "portable"],
);

assert.equal(pkg.build.linux.icon, "build/icons");
for (const size of [16, 24, 32, 48, 64, 96, 128, 256, 512]) {
  const file = `desktop/electron/build/icons/${size}x${size}.png`;
  const png = fs.readFileSync(file);
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
}
const ico = fs.readFileSync("desktop/electron/build/icon.ico");
assert.equal(ico.readUInt16LE(2), 1);
const icoSizes = [];
for (let i = 0; i < ico.readUInt16LE(4); i += 1) {
  const offset = 6 + i * 16;
  icoSizes.push(ico[offset] || 256);
}
assert.ok(icoSizes.includes(256));
assert.equal(pkg.build.executableName, "daftar-al-duyun");
assert.match(pkg.scripts["dist:linux"], /--publish never/);
assert.match(pkg.scripts["dist:win"], /--publish never/);
assert.ok(pkg.build.rpm.depends.includes("libsecret"));
assert.ok(fs.existsSync("desktop/README.md"));
assert.ok(fs.existsSync(`release-notes/${app.version}.md`));
assert.match(rootPkg.scripts["desktop:web"], /--clear/);
assert.match(main, /contextIsolation:\s*true/);
assert.match(main, /nodeIntegration:\s*false/);
assert.match(main, /sandbox:\s*true/);
assert.match(main, /protocol\.handle\("app"/);
assert.match(main, /app:\/\/bundle/);
assert.match(main, /safeStorage/);
assert.match(main, /packagedChannel/);
assert.match(main, /canonicalSecureKey/);
assert.match(main, /const DEVICE_ID_KEY = "daftar-al-duyun\.device-id"/);
assert.match(main, /\[DEVICE_ID_KEY\]:\s*"device-id\.bin"/);
assert.match(main, /telegram-login-state/);
assert.match(main, /install-id/);
assert.match(main, /desktop:save-pdf/);
assert.match(main, /loadFile\(tempHtml\)/);
assert.match(main, /unlink\(tempHtml\)/);
assert.doesNotMatch(main, /data:text\/html/);
assert.match(preload, /contextBridge\.exposeInMainWorld\("daftarDesktop"/);
assert.match(preload, /secureStore/);
assert.match(preload, /copyText/);
assert.match(main, /desktop:copy-text/);
assert.match(main, /clipboard\.writeText/);
assert.match(copyCode, /daftarDesktop\?\.copyText/);
assert.match(lock, /isDesktopApp/);
assert.match(lock, /globalThis\.daftarDesktop/);
assert.match(workflow, /workflow_run:/);
assert.match(workflow, /gh release upload/);
assert.match(workflow, /Resolve desktop channel/);
assert.match(workflow, /EXPO_PUBLIC_CHANNEL/);
assert.match(workflow, /Verify release tag matches workflow commit/);
assert.match(workflow, /commits\/\$\{VERSION\}/);

console.log(
  "ok - desktop config, version, security defaults, platform targets, and release workflow",
);
