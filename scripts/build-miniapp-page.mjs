import { readFile, writeFile } from "node:fs/promises";

const source = new URL(
  "../cloudflare/telegram-worker/src/miniapp.html",
  import.meta.url,
);
const target = new URL(
  "../cloudflare/telegram-worker/src/miniapp-page.js",
  import.meta.url,
);
const html = await readFile(source, "utf8");
await writeFile(
  target,
  `// Generated from miniapp.html by scripts/build-miniapp-page.mjs\nexport const MINIAPP_HTML = ${JSON.stringify(html)};\n`,
);
console.log("ok - built cloudflare/telegram-worker/src/miniapp-page.js");
