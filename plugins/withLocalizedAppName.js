const { AndroidConfig, withDangerousMod, withStringsXml } =
  require("@expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");
const metadata = require("../app-metadata.json");

const escapeXml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const stringsXml = (name) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="app_name">${escapeXml(
    name,
  )}</string>\n</resources>\n`;

module.exports = function withLocalizedAppName(config) {
  config = withStringsXml(config, (config) => {
    config.modResults = AndroidConfig.Strings.setStringItem(
      [{ $: { name: "app_name" }, _: metadata.name.en }],
      config.modResults,
    );
    return config;
  });

  return withDangerousMod(config, [
    "android",
    async (config) => {
      const resDir = path.join(
        config.modRequest.projectRoot,
        "android/app/src/main/res",
      );
      for (const [language, name] of Object.entries(metadata.name)) {
        const valuesDir = path.join(resDir, `values-${language}`);
        fs.mkdirSync(valuesDir, { recursive: true });
        fs.writeFileSync(path.join(valuesDir, "strings.xml"), stringsXml(name));
      }
      return config;
    },
  ]);
};
