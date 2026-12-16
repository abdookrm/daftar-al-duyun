import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const exists = (file) => fs.existsSync(path.join(root, file));
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const { version } = JSON.parse(read("package.json"));
const readme = read("README.md");
const manifest = JSON.parse(read("docs/screenshots/manifest.json"));

const latest = readme.match(
  /<!-- latest-release:start -->([\s\S]*?)<!-- latest-release:end -->/,
)?.[1];
assert(latest, "README.md is missing the latest-release block");
assert(
  latest.includes(`release-notes/${version}.md`),
  `latest-release block does not link release-notes/${version}.md`,
);
assert(
  latest.includes(version),
  `latest-release block does not mention ${version}`,
);

const screenshots = readme.match(
  /<!-- screenshots:start -->([\s\S]*?)<!-- screenshots:end -->/,
)?.[1];
assert(screenshots, "README.md is missing the screenshots block");
assert(
  screenshots.includes(`الإصدار ${manifest.version}`),
  "screenshots block version does not match the manifest",
);
const referenced = [...screenshots.matchAll(/src="([^"]+)"/g)]
  .map((match) => match[1])
  .filter((source) => !/^https?:/.test(source));
assert(referenced.length > 0, "screenshots block has no local images");
for (const source of referenced)
  assert(exists(source), `README screenshot is missing: ${source}`);

for (const screen of manifest.screens) {
  for (const field of ["light", "dark"]) {
    if (!screen[field]) continue;
    const source = `docs/screenshots/${screen[field]}`;
    assert(exists(source), `manifest screenshot is missing: ${source}`);
    assert(
      screenshots.includes(source),
      `README screenshots block does not reference ${source}`,
    );
  }
}

assert(
  exists(`release-notes/${version}.md`),
  `missing release notes for ${version}`,
);
assert(
  exists("docs/screenshots/README.md"),
  "missing docs/screenshots/README.md",
);
assert(
  read("docs/screenshots/README.md").includes(manifest.version),
  "docs/screenshots/README.md version does not match the manifest",
);
assert(exists("screenshots/gallery.html"), "missing screenshots/gallery.html");
assert(
  read("screenshots/gallery.html").includes(manifest.version),
  "screenshots/gallery.html version does not match the manifest",
);

const docsGallery = read("docs/screenshots/README.md");
for (const source of [...docsGallery.matchAll(/src="([^"]+)"/g)].map(
  (match) => match[1],
)) {
  const resolved = path.join(root, "docs/screenshots", source);
  assert(fs.existsSync(resolved), `docs gallery image is missing: ${source}`);
}

const gallery = read("screenshots/gallery.html");
for (const source of [...gallery.matchAll(/src="([^"]+)"/g)].map(
  (match) => match[1],
)) {
  const resolved = path.join(root, "screenshots", source);
  assert(fs.existsSync(resolved), `gallery image is missing: ${source}`);
}

const badges = ["version.svg", "license.svg", "platforms.svg", "languages.svg"];
for (const name of badges)
  assert(exists(`docs/badges/${name}`), `missing docs/badges/${name}`);
assert(
  read("docs/badges/version.svg").includes(`v${version}`),
  `version badge does not match ${version}`,
);

console.log(
  `ok - README, ${referenced.length} screenshots, manifest ${manifest.version}, and badges match ${version}`,
);
