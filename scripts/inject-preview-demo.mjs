import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webRoot = path.join(root, "desktop", "electron", "web");
const demoPath = path.join(root, "screenshots", "demo-store.json");
const demo = JSON.parse(fs.readFileSync(demoPath, "utf8"));
const seeded = {
  ...demo,
  settings: {
    ...(demo.settings || {}),
    liveStats: {
      enabled: true,
      showParallelTotals: true,
      ...(demo.settings?.liveStats || {}),
    },
  },
};
const payload = JSON.stringify(seeded).replace(/</g, "\\u003c");

const seedScript = `(() => {
  try {
    const key = "daftar-al-duyun:data";
    const demo = ${payload};
    const force = new URLSearchParams(location.search).get("demo") === "1";
    if (!localStorage.getItem(key) || force) {
      const raw = JSON.stringify(demo);
      localStorage.setItem(key, raw);
      localStorage.setItem(key + ":backup", raw);
      localStorage.removeItem("daftar-al-duyun:analytics-cache:v2");
    }
  } catch (error) {
    console.warn("Demo seed skipped", error);
  }
})();
`;

fs.writeFileSync(path.join(webRoot, "demo-seed.js"), seedScript);
fs.copyFileSync(demoPath, path.join(webRoot, "demo-store.json"));

const indexPath = path.join(webRoot, "index.html");
let html = fs.readFileSync(indexPath, "utf8");
if (!html.includes("/demo-seed.js")) {
  const bundle = /<script src="\/_expo\/static\/js\/web\/[^"]+" defer><\/script>/;
  if (bundle.test(html)) {
    html = html.replace(bundle, (tag) => `<script src="/demo-seed.js"></script>\n${tag}`);
  } else {
    html = html.replace("</body>", '<script src="/demo-seed.js"></script>\n</body>');
  }
  fs.writeFileSync(indexPath, html);
}

console.log("preview demo data injected into desktop/electron/web");
