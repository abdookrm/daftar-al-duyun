import { spawnSync } from "node:child_process";

const scripts = [
  "test:imports",
  "test:format",
  "test:fonts",
  "test:compat",
  "test:a11y",
  "test:performance",
  "test:state",
  "test:v9",
  "test:legacy",
  "test:statement",
  "test:themes",
  "test:direction",
  "test:settings",
  "test:notifications",
  "test:reports",
  "test:analytics",
  "test:charts",
  "test:backup",
  "test:extensions",
  "test:backup-auth",
  "test:backup-crypto",
  "test:ledger",
  "test:properties",
  "test:stats",
  "test:currency-model",
  "test:live-stats",
  "test:pairing",
  "test:sync",
  "test:sync-server",
  "test:sync-guard",
  "test:dropbox-sync",
  "test:net",
  "test:desktop",
  "test:release",
  "test:manifest",
  "test:metadata",
  "test:flatpak",
  "test:update",
  "test:trash",
  "test:analytics-cache",
  "test:daily-stats",
  "test:pin-crypto",
  "test:secret-sanitize",
  "test:diagnostics",
  "test:telegram-worker",
  "test:cloud-config",
  "test:telegram-bot",
  "test:telegram-login",
  "test:telegram-miniapp",
  "test:upgrade",
  "test:i18n",
  "test:i18n-usage",
  "test:docs",
  "release:check",
];

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
for (const name of scripts) {
  console.log(`\n▶ ${name}`);
  const result = spawnSync(npm, ["run", "--silent", name], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
console.log(`\nAll ${scripts.length} checks passed.`);
