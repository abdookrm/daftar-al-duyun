import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    version: { type: "string" },
    sha256: { type: "string" },
    date: { type: "string" },
  },
});

const version = values.version;
const sha256 = values.sha256;
const date = values.date || new Date().toISOString().slice(0, 10);

if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error("--version must be a plain semantic version, for example 1.2.0");
}
if (!sha256 || !/^[a-f0-9]{64}$/i.test(sha256)) {
  throw new Error("--sha256 must be a 64-character hex SHA-256 digest");
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
  throw new Error("--date must use YYYY-MM-DD");
}

const root = path.resolve(import.meta.dirname, "..");
const flatpakDir = path.join(root, "flatpak");

function render(templateName, outputName) {
  const source = fs.readFileSync(path.join(flatpakDir, templateName), "utf8");
  const rendered = source
    .replaceAll("@VERSION@", version)
    .replaceAll("@SHA256@", sha256.toLowerCase())
    .replaceAll("@DATE@", date);
  fs.writeFileSync(path.join(flatpakDir, outputName), rendered);
  console.log(`updated flatpak/${outputName}`);
}

render("manifest.template.yml", "io.github.abdookrm.DaftarAlDuyun.yml");
render("metainfo.template.xml", "io.github.abdookrm.DaftarAlDuyun.metainfo.xml");
