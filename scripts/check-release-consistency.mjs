import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (file) =>
  JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const app = readJson("app.json").expo;
const version = String(app.version || "");
const expectedCode = (() => {
  const [major, minor, patch] = version.split(".").map(Number);
  return major * 1000000 + minor * 1000 + patch * 10 + 1;
})();
const configuredCode = Number(app.android?.versionCode || 0);
const workerVersion = fs
  .readFileSync(
    path.join(root, "cloudflare/telegram-worker/src/version.js"),
    "utf8",
  )
  .match(/APP_VERSION\s*=\s*"([^"]+)"/)?.[1];

const flatpakVersion = fs
  .readFileSync(
    path.join(root, "flatpak/io.github.abdookrm.daftar_al_duyun.metainfo.xml"),
    "utf8",
  )
  .match(/<release version="([^"]+)"/)?.[1];
const rpmSpec = fs.readFileSync(
  path.join(root, "packaging/rpm/daftar-al-duyun.spec"),
  "utf8",
);
const rpmVersion = rpmSpec.match(/^Version:\s*(\S+)/m)?.[1];
const rpmCommit = rpmSpec.match(/^%global commit\s*(\S+)/m)?.[1];
const miniappVersion = fs
  .readFileSync(
    path.join(root, "cloudflare/telegram-worker/src/miniapp-page.js"),
    "utf8",
  )
  .match(/v(\d+\.\d+\.\d+)/)?.[1];
const androidGradlePath = path.join(root, "android/app/build.gradle");
const androidGradle = fs.existsSync(androidGradlePath)
  ? fs.readFileSync(androidGradlePath, "utf8")
  : "";
const androidVersionName = androidGradle
  ? androidGradle.match(/versionName\s+"([^"]+)"/)?.[1]
  : version;
const androidVersionCode = androidGradle
  ? Number(androidGradle.match(/versionCode\s+(\d+)/)?.[1] || 0)
  : configuredCode;

const checks = [
  ["package.json", readJson("package.json").version],
  ["package-lock.json", readJson("package-lock.json").version],
  [
    "desktop/electron/package.json",
    readJson("desktop/electron/package.json").version,
  ],
  [
    "desktop/electron/package-lock.json",
    readJson("desktop/electron/package-lock.json").version,
  ],
  [
    "cloudflare/telegram-worker/package.json",
    readJson("cloudflare/telegram-worker/package.json").version,
  ],
  ["cloudflare/telegram-worker/src/version.js", workerVersion],
  ["cloudflare/telegram-worker/src/miniapp-page.js", miniappVersion],
  ["flatpak metainfo", flatpakVersion],
  ["rpm spec", rpmVersion],
  ["rpm spec commit", rpmCommit],
  ["android versionName", androidVersionName],
  ["app.json extra.releaseTag", app.extra?.releaseTag],
];
const failures = checks.filter(([, value]) => value !== version);
if (failures.length) {
  for (const [name, value] of failures)
    console.error(`${name}: expected ${version}, found ${value}`);
  process.exit(1);
}
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Invalid semantic version: ${version}`);
  process.exit(1);
}
if (configuredCode < expectedCode) {
  console.error(
    `Android versionCode ${configuredCode} is below the minimum ${expectedCode}`,
  );
  process.exit(1);
}
if (androidGradle && androidVersionCode !== configuredCode) {
  console.error(
    `android/app/build.gradle versionCode ${androidVersionCode} does not match app.json ${configuredCode}`,
  );
  process.exit(1);
}
const notes = path.join(root, "release-notes", `${version}.md`);
if (!fs.existsSync(notes) || fs.statSync(notes).size === 0) {
  console.error(`Missing release notes: release-notes/${version}.md`);
  process.exit(1);
}
console.log(
  `ok - version ${version}, versionCode ${configuredCode}, release notes present`,
);
