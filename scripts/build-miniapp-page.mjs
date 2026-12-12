import { readFile, writeFile } from "node:fs/promises";

const source = new URL(
  "../cloudflare/telegram-worker/src/miniapp.html",
  import.meta.url,
);
const target = new URL(
  "../cloudflare/telegram-worker/src/miniapp-page.js",
  import.meta.url,
);
const betaTarget = new URL(
  "../cloudflare/telegram-worker/src/miniapp-beta-page.js",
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
const betaHtml = html
  .replace(
    "<title>دفتر الديون — لوحة الإحصائيات</title>",
    "<title>دفتر الديون — لوحة الإحصائيات (بيتا)</title>",
  )
  .replace(
    "</style>",
    ".beta-banner{position:sticky;top:0;z-index:50;background:#f59e0b;color:#111827;text-align:center;padding:6px 10px;font-size:12px;font-weight:700}</style>",
  )
  .replace(
    "<body>",
    '<body><div class="beta-banner">🧪 نسخة بيتا — البيانات معزولة عن الإنتاج</div>',
  )
  .replace(
    '<h1>${esc(t("appTitle"))}</h1>',
    '<h1>${esc(t("appTitle"))} — Beta</h1>',
  )
  .replace('fetch("/api/miniapp/summary"', 'fetch("/api/beta/miniapp/summary"');
await writeFile(
  target,
  `// Generated from miniapp.html by scripts/build-miniapp-page.mjs\nexport const MINIAPP_HTML = ${JSON.stringify(html)};\n`,
);
await writeFile(
  betaTarget,
  `// Generated from miniapp.html by scripts/build-miniapp-page.mjs\nexport const MINIAPP_BETA_HTML = ${JSON.stringify(betaHtml)};\n`,
);
console.log(
  `ok - built cloudflare/telegram-worker/src/miniapp-page.js and miniapp-beta-page.js (v${version})`,
);
