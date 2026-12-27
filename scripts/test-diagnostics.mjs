import assert from "node:assert/strict";
import {
  buildDiagnosticReport,
  countEntries,
  createEntry,
  describeError,
  entryLine,
  groupEntries,
  migrateStoredLog,
  parseEntries,
  redactText,
  rotateLog,
  sanitizeDeep,
} from "../src/diagnostics-core.js";

// Redaction: secrets never reach the report, plain diagnostics survive.
assert.equal(redactText("token=abcd1234"), "token=[redacted]");
assert.equal(
  redactText("authorization: Bearer sl.abcdef"),
  "authorization: Bearer [redacted]",
);
assert.match(redactText("bot123456:AAH-xyz"), /bot\[redacted\]/);
assert.equal(redactText("user@example.com"), "[email]");
assert.match(redactText(`id ${"a".repeat(60)}`), /\[redacted\]/);

assert.deepEqual(
  sanitizeDeep({ pin: "1234", hasPin: true, nested: { accessToken: "abcd" } }),
  { pin: "[redacted]", hasPin: true, nested: { accessToken: "[redacted]" } },
);
assert.equal(
  sanitizeDeep({ a: { b: { c: { d: { e: { f: 1 } } } } } }).a.b.c.d.e,
  "[depth]",
);
const circular = { name: "x" };
circular.self = circular;
assert.equal(sanitizeDeep(circular).self, "[circular]");
assert.deepEqual(
  sanitizeDeep({ list: Array.from({ length: 30 }, (_, i) => i) }).list.length,
  20,
);

// Error description keeps transport facts used to diagnose Dropbox failures.
const failure = new Error("path/not_found/.. (state.enc)");
failure.syncPhase = "download";
failure.httpStatus = 409;
failure.errorSummary = "path/not_found/..";
failure.requestId = "req-123";
failure.httpPath = "files/download";
failure.syncDetails = { rev: "0f1e2d", bytes: 5120, pin: "1234" };
failure.stack = "Error: x\n  at one\n  at two";
const described = describeError(failure);
assert.equal(described.phase, "download");
assert.equal(described.http, 409);
assert.equal(described.requestId, "req-123");
assert.equal(described.api, "files/download");
assert.equal(described.details.rev, "0f1e2d");
assert.equal(described.details.pin, "[redacted]");
assert.match(described.stack, /at one/);
assert.equal(describeError("boom").msg, "boom");

// Entry shape: trace deltas, JSONL round trip, grouping and rotation.
const at = new Date("2026-12-26T10:00:00.000Z");
const entry = createEntry({
  error: failure,
  op: "Dropbox sync",
  at,
  trace: [
    { step: "upload.start", t: at.getTime() - 900, data: { bytes: 2048 } },
    { step: "upload.fail", t: at.getTime() - 100, data: { http: 400 } },
  ],
});
assert.equal(entry.v, 1);
assert.equal(entry.op, "Dropbox sync");
assert.equal(entry.phase, "download");
assert.equal(entry.http, 409);
assert.equal(entry.trace[0].dt, 900);
assert.equal(entry.trace[1].dt, 100);
const line = entryLine(entry);
assert.equal(JSON.parse(line).msg, entry.msg);
assert.equal(parseEntries(`${line}\nnot json`).length, 2);
assert.equal(parseEntries(`${line}\nnot json`)[1].legacy, true);

const second = createEntry({
  error: failure,
  op: "Dropbox sync",
  at: new Date(at.getTime() + 1000),
});
const groups = groupEntries([entry, second]);
assert.equal(groups.length, 1);
assert.equal(groups[0].count, 2);
assert.equal(groupEntries([{ kind: "env" }]).length, 0);

const env = entryLine({
  v: 1,
  kind: "env",
  t: at.toISOString(),
  env: { platform: "android" },
});
const rotated = rotateLog(
  [env, ...Array.from({ length: 20 }, () => line)].join("\n"),
  { maxEntries: 5 },
);
assert.equal(countEntries(rotated), 5);
assert.match(rotated.split("\n")[0], /"kind":"env"/);
assert.equal(countEntries(rotateLog(`${line}\n${line}`, { maxChars: 40 })), 1);

// A value shared by two keys is not a cycle and must stay readable.
const shared = { rev: "abc" };
assert.deepEqual(sanitizeDeep({ a: shared, b: shared }), {
  a: { rev: "abc" },
  b: { rev: "abc" },
});

// Size trimming keeps the newest environment record.
const wide = entryLine({
  v: 1,
  kind: "env",
  t: at.toISOString(),
  env: { note: "x".repeat(120) },
});
const trimmed = rotateLog(`${wide}\n${line}\n${line}`, {
  maxChars: wide.length + 40,
});
assert.match(trimmed.split("\n")[0], /"kind":"env"/);
assert.equal(countEntries(trimmed), 2);

// Legacy plain-text logs become one readable record.
const legacy = migrateStoredLog(
  "Daftar al-Duyun error log\n[2026-01-01] boom\n---",
);
assert.equal(countEntries(legacy), 1);
assert.equal(JSON.parse(legacy).kind, "legacy");
assert.equal(migrateStoredLog(`${line}\n${line}`), `${line}\n${line}`);

// Report: environment, grouped summary, timeline and raw JSONL.
const report = buildDiagnosticReport({
  text: [env, line, entryLine(second)].join("\n"),
  environment: { platform: "android", osVersion: "14", sync: { hasPin: true } },
  appVersion: "1.4.12",
  platform: "android",
  locale: "ar",
  device: "HONOR MTN-NX1",
  now: at,
});
assert.match(report, /Daftar al-Duyun diagnostics/);
assert.match(report, /Context: .*"platform":"android"/);
assert.match(report, /Summary\n1\. /);
assert.match(report, /×2/);
assert.match(report, /http 409/);
assert.match(report, /request req-123/);
assert.match(report, /Raw JSONL/);
assert.doesNotMatch(report, /1234/);
assert.equal(
  buildDiagnosticReport({ text: "" }).includes("(no errors recorded)"),
  true,
);

console.log(
  "ok - diagnostics core redacts, groups and reports complete details",
);
