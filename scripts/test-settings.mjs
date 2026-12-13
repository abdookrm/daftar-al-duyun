import assert from "node:assert/strict";
import {
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
  labelOf,
  searchSettings,
  sectionById,
  sectionItems,
  validateSettingsRegistry,
} from "../src/settings-registry.js";

assert.deepEqual(validateSettingsRegistry(), []);

const sectionIds = SETTINGS_SECTIONS.map((section) => section.id);
assert.equal(new Set(sectionIds).size, sectionIds.length);
assert.ok(SETTINGS_SECTIONS.every((section) => section.items.length > 0));
assert.ok(
  SETTINGS_SECTIONS.every(
    (section) =>
      labelOf(section.title, "ar") &&
      labelOf(section.title, "en") &&
      labelOf(section.subtitle, "ar") &&
      labelOf(section.subtitle, "en"),
  ),
);

const itemIds = SETTINGS_SECTIONS.flatMap((section) =>
  section.items.map((item) => item.id),
);
assert.equal(new Set(itemIds).size, itemIds.length);

const backup = sectionById("backup");
assert.ok(backup);
assert.deepEqual(
  sectionItems(backup).map((item) => item.id),
  ["localBackup", "cloudBackup", "lanSync", "autoBackup", "importExport"],
);

const arabicBackup = searchSettings("النسخ", "ar");
assert.ok(arabicBackup.some((result) => result.section.id === "backup"));
assert.ok(
  arabicBackup
    .find((result) => result.section.id === "backup")
    .items.some((item) => item.id === "cloudBackup"),
);

const englishTelegram = searchSettings("telegram", "en");
assert.ok(
  englishTelegram.some(
    (result) =>
      result.section.id === "backup" &&
      result.items.some((item) => item.id === "cloudBackup"),
  ),
);
const englishProfile = searchSettings("telegram", "en");
assert.equal(englishProfile[0]?.section.id, "profile");
assert.ok(
  englishProfile[0].items.some((item) => item.id === "telegramAccount"),
);

const pin = searchSettings("pin", "en");
assert.equal(pin[0]?.section.id, "security");

const font = searchSettings("خط", "ar");
assert.equal(font[0]?.section.id, "appearance");
assert.ok(font[0].items.some((item) => item.id === "fontScale"));

const notifications = searchSettings("إشعارات", "ar");
assert.equal(notifications[0]?.section.id, "notifications");
assert.ok(notifications[0].items.some((item) => item.id === "dueReminders"));

const density = searchSettings("كثافة", "ar");
assert.equal(density[0]?.section.id, "appearance");
assert.ok(density[0].items.some((item) => item.id === "displayDensity"));

const reports = searchSettings("كشف حساب", "ar");
assert.equal(reports[0]?.section.id, "data");
assert.ok(reports[0].items.some((item) => item.id === "reports"));

assert.deepEqual(searchSettings("شيء غير موجود", "ar"), []);

const broken = validateSettingsRegistry(
  [
    {
      id: "bad",
      group: "missing",
      order: "x",
      title: { ar: "", en: "" },
      subtitle: { ar: "", en: "" },
      items: [
        {
          id: "same",
          order: 1,
          control: "",
          scope: "bad",
          title: { ar: "", en: "" },
          description: { ar: "", en: "" },
          keywords: [],
        },
      ],
    },
  ],
  SETTINGS_GROUPS,
);
assert.ok(broken.length > 0);
assert.ok(broken.some((error) => error.includes("group")));
assert.ok(broken.some((error) => error.includes("order")));
assert.ok(broken.some((error) => error.includes("scope")));

console.log(
  "ok - settings registry, grouping, labels, validation, and Arabic/English search",
);
console.log("12/12 passed");
