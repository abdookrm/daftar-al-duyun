const RELEASE_PROPERTIES = {
  "android.enableShrinkResourcesInReleaseBuilds": "true",
  "expo.gif.enabled": "false",
  "expo.webp.enabled": "false",
};

function applyReleaseProperties(properties) {
  const next = Array.isArray(properties) ? [...properties] : [];
  for (const [key, value] of Object.entries(RELEASE_PROPERTIES)) {
    const existing = next.find(
      (item) => item?.type === "property" && item.key === key,
    );
    if (existing) existing.value = value;
    else next.push({ type: "property", key, value });
  }
  return next;
}

module.exports = function withReleaseOptimizations(config) {
  const { withGradleProperties } = require("@expo/config-plugins");
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = applyReleaseProperties(cfg.modResults);
    return cfg;
  });
};

module.exports.applyReleaseProperties = applyReleaseProperties;
module.exports.RELEASE_PROPERTIES = RELEASE_PROPERTIES;
