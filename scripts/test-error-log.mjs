import assert from "node:assert/strict";
import {
  ERROR_LOG_SEPARATOR,
  buildErrorLogReport,
  countErrorLogEntries,
  formatErrorEntry,
  sanitizeErrorText,
  trimErrorLog,
} from "../src/error-log-core.js";

const sanitized = sanitizeErrorText(
  "bot123456:ABCdef token Bearer abc.def user@example.com pin=1234",
);
assert.doesNotMatch(sanitized, /ABCdef/);
assert.doesNotMatch(sanitized, /abc\.def/);
assert.doesNotMatch(sanitized, /user@example\.com/);
assert.doesNotMatch(sanitized, /1234/);
assert.match(sanitized, /bot\[redacted\]/);
assert.match(sanitized, /\[email\]/);

const entry = formatErrorEntry(new Error("backup failed"), "Dropbox backup");
assert.match(entry, /Dropbox backup: backup failed/);
assert.match(entry, /^\[\d{4}-\d{2}-\d{2}T/);

let text = "";
for (let index = 0; index < 205; index += 1)
  text += `${index ? ERROR_LOG_SEPARATOR : ""}entry ${index}`;
const trimmed = trimErrorLog(text);
assert.equal(countErrorLogEntries(trimmed), 200);
assert.ok(trimmed.startsWith("entry 5\n"));

const report = buildErrorLogReport({
  text: entry,
  appVersion: "1.4.7",
  platform: "android",
  locale: "ar",
  device: "Pixel",
});
assert.match(report, /Daftar al-Duyun error log/);
assert.match(report, /App: 1\.4\.7/);
assert.match(report, /Platform: android/);
assert.match(report, /Entries: 1/);
assert.match(report, /backup failed/);

console.log("error log checks passed");
