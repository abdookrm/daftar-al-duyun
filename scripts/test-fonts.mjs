import { readFile } from "node:fs/promises";
import { APP_FONT_STACK, APP_MONO_FONT_STACK } from "../src/fonts.js";

const requiredFamilies = [
  "Noto Sans Arabic",
  "Noto Sans CJK SC",
  "Noto Sans CJK TC",
  "Noto Sans CJK JP",
  "Noto Sans CJK KR",
  "Noto Sans Devanagari",
  "Noto Sans Bengali",
  "Segoe UI",
  "PingFang SC",
  "Microsoft YaHei",
  "Nirmala UI",
  "system-ui",
  "sans-serif",
  "Noto Color Emoji",
];
for (const family of requiredFamilies) {
  if (!APP_FONT_STACK.includes(`"${family}"`) && !APP_FONT_STACK.includes(family)) {
    throw new Error(`font stack is missing ${family}`);
  }
}
if (!APP_MONO_FONT_STACK.includes("monospace")) {
  throw new Error("monospace stack is missing monospace fallback");
}

const consumers = [
  ["src/reports/html.js", "APP_FONT_STACK"],
  ["src/statement-report.js", "APP_FONT_STACK"],
  ["src/web-metadata.js", "APP_FONT_STACK"],
  ["cloudflare/telegram-worker/src/miniapp.html", "Noto Sans Bengali"],
  ["cloudflare/telegram-worker/src/telegram-login.js", "Noto Sans Bengali"],
];
for (const [file, marker] of consumers) {
  const source = await readFile(new URL(`../${file}`, import.meta.url), "utf8");
  if (!source.includes(marker)) {
    throw new Error(`${file} does not use the shared font fallback (${marker})`);
  }
  if (/font-family:\s*-apple-system/.test(source)) {
    throw new Error(`${file} still contains the old font stack`);
  }
}

console.log("ok - font fallbacks cover Arabic, CJK, Devanagari, Bengali, and Latin");
