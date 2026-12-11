const ABI_SPLITS = `    splits {
        abi {
            reset()
            enable !project.hasProperty("disableAbiSplits")
            universalApk false
            include "armeabi-v7a", "arm64-v8a", "x86", "x86_64"
        }
    }
`;

function applyAbiSplits(contents) {
  if (/splits\s*\{/.test(contents)) {
    return contents
      .replace(
        /(splits\s*\{[\s\S]*?abi\s*\{[\s\S]*?)enable\s+[^\n]+/,
        '$1enable !project.hasProperty("disableAbiSplits")',
      )
      .replace(/(splits\s*\{[\s\S]*?abi\s*\{[\s\S]*?)universalApk\s+[^\n]+/, '$1universalApk false');
  }
  const marker = '    buildTypes {';
  const index = contents.indexOf(marker);
  if (index === -1) {
    throw new Error('withAbiSplits: could not find the buildTypes block in android/app/build.gradle');
  }
  return contents.slice(0, index) + ABI_SPLITS + '\n' + contents.slice(index);
}

module.exports = function withAbiSplits(config) {
  const { withAppBuildGradle } = require('@expo/config-plugins');
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withAbiSplits: only the Groovy android/app/build.gradle is supported');
    }
    cfg.modResults.contents = applyAbiSplits(cfg.modResults.contents);
    return cfg;
  });
};

module.exports.applyAbiSplits = applyAbiSplits;
