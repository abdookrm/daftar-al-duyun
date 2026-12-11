import { readFile, writeFile } from "node:fs/promises";

const source = new URL(
  "../cloudflare/telegram-worker/src/miniapp.html",
  import.meta.url,
);
const target = new URL(
  "../cloudflare/telegram-worker/src/miniapp-page.js",
  import.meta.url,
);
const appConfig = JSON.parse(
  await readFile(new URL("../app.json", import.meta.url), "utf8"),
);
const version = String(appConfig?.expo?.version || "").trim();
if (!/^\d+\.\d+\.\d+$/.test(version))
  throw new Error(`Invalid app version: ${version}`);

const raw = await readFile(source, "utf8");
if (!raw.includes("__APP_VERSION__"))
  throw new Error("miniapp.html must include the __APP_VERSION__ placeholder");
const html = raw.replaceAll("__APP_VERSION__", version);
await writeFile(
  target,
  `// Generated from miniapp.html by scripts/build-miniapp-page.mjs\nexport const MINIAPP_HTML = ${JSON.stringify(html)};\n`,
);
console.log(`ok - built cloudflare/telegram-worker/src/miniapp-page.js (v${version})`);
