module.exports = function withLocalNetwork(config) {
  const { withAndroidManifest } = require("@expo/config-plugins");
  return withAndroidManifest(config, (cfg) => {
    const application = cfg.modResults.manifest?.application?.[0];
    if (application) {
      application.$ = application.$ || {};
      application.$["android:usesCleartextTraffic"] = "true";
    }
    return cfg;
  });
};
