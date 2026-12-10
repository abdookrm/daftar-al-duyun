import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const metadata = JSON.parse(read("app-metadata.json"));
const app = JSON.parse(read("app.json")).expo;
const desktop = JSON.parse(read("desktop/electron/package.json"));
const installer = read("desktop/electron/build/installer.nsh");
const flatpakDesktop = read("flatpak/io.github.abdookrm.daftar_al_duyun.desktop");
const metainfo = read("flatpak/io.github.abdookrm.daftar_al_duyun.metainfo.xml");

for (const language of ["ar", "en"]) {
  assert.ok(metadata.name[language]);
  assert.ok(metadata.shortDescription[language]);
  assert.ok(metadata.shortDescription[language].length <= 80);
  assert.ok(metadata.description[language]);
}

assert.equal(app.name, metadata.name.en);
assert.equal(app.web.name, metadata.name.en);
assert.equal(app.web.shortName, metadata.name.en);
assert.equal(app.web.lang, "en");
assert.ok(app.plugins.includes("./plugins/withLocalizedAppName"));
assert.ok(fs.existsSync("plugins/withLocalizedAppName.js"));

assert.equal(desktop.build.linux.desktop.entry.Name, metadata.name.en);
assert.equal(
  desktop.build.linux.desktop.entry["Name[ar]"],
  metadata.name.ar,
);
assert.equal(desktop.build.nsis.shortcutName, "$(appName)");
assert.equal(desktop.build.nsis.uninstallDisplayName, "$(appName) ${version}");
assert.equal(desktop.build.nsis.include, "installer.nsh");
assert.ok(desktop.build.nsis.installerLanguages.includes("ar_SA"));
assert.ok(fs.existsSync("desktop/electron/build/installer.nsh"));
assert.doesNotMatch(installer, /MUI_LANGUAGE/);
assert.match(installer, /LangString appName \$\{LANG_ENGLISH\} "Debt Ledger"/);
assert.match(installer, /LangString appName \$\{LANG_ARABIC\} "دفتر الديون"/);

assert.match(flatpakDesktop, /^Name=Debt Ledger$/m);
assert.match(flatpakDesktop, /^Name\[ar\]=دفتر الديون$/m);
assert.match(metainfo, /<name>Debt Ledger<\/name>/);
assert.match(metainfo, /<name xml:lang="ar">دفتر الديون<\/name>/);
assert.match(metainfo, /<summary>Debt ledger and client management<\/summary>/);
assert.match(metainfo, /<summary xml:lang="ar">إدارة الديون والعملاء<\/summary>/);

for (const language of ["ar", "en-US"]) {
  const base = `fastlane/metadata/android/${language}`;
  assert.equal(read(`${base}/title.txt`).trim(), metadata.name[language === "ar" ? "ar" : "en"]);
  assert.equal(
    read(`${base}/short_description.txt`).trim(),
    metadata.shortDescription[language === "ar" ? "ar" : "en"],
  );
  assert.ok(read(`${base}/full_description.txt`).trim().length > 0);
}

console.log("ok - localized app names, short descriptions, and store metadata");
