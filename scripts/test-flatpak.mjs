import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const version = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8")).expo.version;
const flatpakDir = path.join(root, "flatpak");
const manifest = fs.readFileSync(path.join(flatpakDir, "io.github.abdookrm.daftar_al_duyun.yml"), "utf8");
const metainfo = fs.readFileSync(path.join(flatpakDir, "io.github.abdookrm.daftar_al_duyun.metainfo.xml"), "utf8");
const desktop = fs.readFileSync(path.join(flatpakDir, "io.github.abdookrm.daftar_al_duyun.desktop"), "utf8");

assert.match(manifest, /^app-id: io\.github\.abdookrm\.daftar_al_duyun$/m);
assert.match(manifest, /^runtime-version: '26\.08'$/m);
assert.match(manifest, /^sdk-extensions:\n  - org\.freedesktop\.Sdk\.Extension\.node22$/m);
assert.match(manifest, new RegExp(`/archive/refs/tags/${version.replaceAll(".", "\\.")}\\.tar\\.gz`));
assert.match(manifest, /^        sha256: [a-f0-9]{64}$/m);
assert.match(manifest, /electron-v45\.6\.1-linux-x64\.zip/);
assert.match(manifest, /electron-v45\.6\.1-linux-arm64\.zip/);
assert.match(manifest, /^      - node-sources\.json$/m);
assert.match(manifest, /--talk-name=org\.freedesktop\.secrets/);
assert.doesNotMatch(manifest, /\.AppImage/);
assert.match(manifest, /share\/licenses\/io\.github\.abdookrm\.daftar_al_duyun\/LICENSE/);

const nodeSources = JSON.parse(fs.readFileSync(path.join(flatpakDir, "node-sources.json"), "utf8"));
assert.ok(Array.isArray(nodeSources));
assert.ok(nodeSources.length > 500);

assert.match(metainfo, /<name>Debt Ledger<\/name>/);
assert.match(metainfo, /<name xml:lang="ar">دفتر الديون<\/name>/);
assert.match(metainfo, /<id>io\.github\.abdookrm\.daftar_al_duyun<\/id>/);
assert.match(metainfo, /<project_license>GPL-3\.0-or-later<\/project_license>/);
assert.match(metainfo, new RegExp(`<release version="${version.replaceAll(".", "\\.")}"`));
assert.match(metainfo, /<launchable type="desktop-id">io\.github\.abdookrm\.daftar_al_duyun\.desktop<\/launchable>/);

assert.match(desktop, /^Name=Debt Ledger$/m);
assert.match(desktop, /^Name\[ar\]=دفتر الديون$/m);
assert.match(desktop, /^Exec=daftar-al-duyun %U$/m);
assert.match(desktop, /^Icon=io\.github\.abdookrm\.daftar_al_duyun$/m);

const icon = fs.readFileSync(path.join(flatpakDir, "io.github.abdookrm.daftar_al_duyun.png"));
assert.equal(icon.subarray(1, 4).toString(), "PNG");
assert.equal(icon.readUInt32BE(16), 512);
assert.equal(icon.readUInt32BE(20), 512);
assert.ok(fs.existsSync(path.join(root, "LICENSE")));

console.log("ok - flatpak manifest, appstream metadata, desktop entry, icon, and license");
