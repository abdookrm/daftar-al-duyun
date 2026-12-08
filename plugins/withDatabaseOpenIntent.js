const MIME_TYPES = [
  'application/x-sqlite3',
  'application/vnd.sqlite3',
  'application/sqlite3',
  'application/octet-stream',
];
const EXTENSIONS = ['db', 'sqlite', 'sqlite3', 'db3'];

const extensionPattern = (extension) =>
  `.*\\.${extension
    .split('')
    .map((character) => `[${character}${character.toUpperCase()}]`)
    .join('')}`;

function dataElement(attributes) {
  return { $: attributes };
}

function addDatabaseIntentFilter(manifest) {
  const application = manifest.manifest?.application?.[0];
  const activities = application?.activity || [];
  const activity = activities.find((item) =>
    String(item.$?.['android:name'] || '').endsWith('.MainActivity'),
  );
  if (!activity) return;

  activity['intent-filter'] = activity['intent-filter'] || [];
  const alreadyAdded = activity['intent-filter'].some((filter) =>
    JSON.stringify(filter).includes('application/x-sqlite3'),
  );
  if (alreadyAdded) return;

  activity['intent-filter'].push({
    action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
    category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
    data: [
      ...MIME_TYPES.map((mimeType) =>
        dataElement({ 'android:scheme': 'content', 'android:mimeType': mimeType }),
      ),
      ...EXTENSIONS.map((extension) =>
        dataElement({
          'android:scheme': 'file',
          'android:pathPattern': extensionPattern(extension),
        }),
      ),
    ],
  });
}

module.exports = function withDatabaseOpenIntent(config) {
  const { withAndroidManifest } = require('@expo/config-plugins');
  return withAndroidManifest(config, (cfg) => {
    addDatabaseIntentFilter(cfg.modResults);
    return cfg;
  });
};

module.exports.addDatabaseIntentFilter = addDatabaseIntentFilter;
