import fs from "node:fs";

const appConfig = JSON.parse(fs.readFileSync("app.json", "utf8"));
const version = String(appConfig?.expo?.version || "").trim();
if (!/^\d+\.\d+\.\d+$/.test(version))
  throw new Error(`Invalid app version: ${version}`);

const versionPath = "cloudflare/telegram-worker/src/version.js";
const versionSource = `// Generated from app.json by scripts/sync-bot-version.mjs\nexport const APP_VERSION = ${JSON.stringify(version)};\n`;
const previous = fs.existsSync(versionPath)
  ? fs.readFileSync(versionPath, "utf8")
  : "";
if (previous !== versionSource) fs.writeFileSync(versionPath, versionSource);

const packagePath = "cloudflare/telegram-worker/package.json";
const pkg = JSON.parse(fs.readFileSync(packagePath, "utf8"));
if (pkg.version !== version) {
  pkg.version = version;
  fs.writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);
}

console.log(`telegram worker -> ${version}`);
