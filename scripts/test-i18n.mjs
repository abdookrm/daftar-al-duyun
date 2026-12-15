import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import EN from "../src/i18n/en/index.js";
import ZH from "../src/i18n/zh/index.js";
import ES from "../src/i18n/es/index.js";
import HI from "../src/i18n/hi/index.js";
import PT from "../src/i18n/pt/index.js";
import RU from "../src/i18n/ru/index.js";
import FR from "../src/i18n/fr/index.js";
import BN from "../src/i18n/bn/index.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const decode = (value) =>
  value
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\");

const keys = new Set();
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(file);
      continue;
    }
    if (!/\.(js|jsx)$/.test(entry.name)) continue;
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g))
      keys.add(decode(match[1]));
    for (const match of source.matchAll(
      /translate\(\s*[^,]+,\s*"((?:[^"\\]|\\.)*)"/g,
    ))
      keys.add(decode(match[1]));
  }
};

walk(path.join(root, "src"));
const missing = [...keys].filter((key) => !Object.hasOwn(EN, key)).sort();
if (missing.length) {
  console.error(`Missing ${missing.length} English translation(s):`);
  for (const key of missing) console.error(`- ${JSON.stringify(key)}`);
  process.exit(1);
}
const placeholders = (value) =>
  [...String(value).matchAll(/\{([A-Za-z0-9_]+)\}/g)]
    .map((match) => match[1])
    .sort();
const languages = { zh: ZH, es: ES, hi: HI, pt: PT, ru: RU, fr: FR, bn: BN };
for (const [code, dictionary] of Object.entries(languages)) {
  const missingInLanguage = Object.keys(EN).filter(
    (key) => !Object.hasOwn(dictionary, key),
  );
  if (missingInLanguage.length) {
    console.error(`${code} is missing ${missingInLanguage.length} key(s)`);
    process.exit(1);
  }
  for (const [key, value] of Object.entries(dictionary)) {
    if (String(value).includes("__PH_")) {
      console.error(`${code} has an unprotected placeholder: ${key}`);
      process.exit(1);
    }
    if (placeholders(value).join() !== placeholders(EN[key]).join()) {
      console.error(`${code} changed placeholders: ${key}`);
      process.exit(1);
    }
  }
}

const { ensureLang, translate } = await import("../src/i18n.js");
if (translate("zh", "حفظ") !== EN["حفظ"]) {
  console.error("zh dictionary loaded before ensureLang");
  process.exit(1);
}
await ensureLang("zh");
if (translate("zh", "حفظ") !== ZH["حفظ"]) {
  console.error("ensureLang did not load zh");
  process.exit(1);
}
if (translate("fr", "حفظ") !== EN["حفظ"]) {
  console.error("unloaded language should fall back to English");
  process.exit(1);
}

console.log(
  `ok - ${keys.size} translation keys are covered across ${Object.keys(languages).length + 2} languages`,
);
