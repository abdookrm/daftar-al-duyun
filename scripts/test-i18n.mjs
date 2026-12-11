import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import EN from "../src/i18n/en/index.js";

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
console.log(`ok - ${keys.size} translation keys are covered`);
