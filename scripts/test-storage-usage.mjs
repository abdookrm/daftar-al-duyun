import assert from "node:assert/strict";
import {
  KEEP_AUTO,
  disposableEntries,
  formatBytes,
  storageKind,
  summarizeStorage,
} from "../src/storage-usage-core.js";

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test("classifies native files and web keys the same way", () => {
  assert.equal(storageKind("data.json"), "primary");
  assert.equal(storageKind("daftar-al-duyun:data"), "primary");
  assert.equal(storageKind("data.json.bak"), "backup");
  assert.equal(storageKind("daftar-al-duyun:data:backup"), "backup");
  assert.equal(storageKind("data-auto-2026-12-24.json"), "auto");
  assert.equal(storageKind("daftar-al-duyun:data:auto:2026-12-24"), "auto");
  assert.equal(storageKind("data.json.tmp"), "temp");
  assert.equal(storageKind("data.corrupt-1766000000000.json"), "corrupt");
  assert.equal(storageKind("daftar-al-duyun:data:corrupt"), "corrupt");
  assert.equal(storageKind("unknown.bin"), "other");
  assert.equal(storageKind(""), "other");
});

test("summarizes total and per-kind size", () => {
  const summary = summarizeStorage([
    { name: "data.json", bytes: 900 },
    { name: "data.json.bak", bytes: 100 },
    { name: "data-auto-2026-12-24.json", bytes: 50 },
    { name: "data-auto-2026-12-23.json", bytes: 30 },
    { name: "data.json.tmp", bytes: 5 },
  ]);
  assert.equal(summary.total, 1085);
  assert.equal(summary.byKind.primary, 900);
  assert.equal(summary.byKind.auto, 80);
  assert.equal(summary.byKind.temp, 5);
  assert.equal(summarizeStorage([]).total, 0);
});

test("only drops temp, corrupt, and auto snapshots past the newest few", () => {
  const entries = [
    { name: "data.json", bytes: 900 },
    { name: "data.json.bak", bytes: 100 },
    { name: "data.json.tmp", bytes: 5 },
    { name: "data.corrupt-1.json", bytes: 7 },
    { name: "data-auto-2026-12-01.json", bytes: 10 },
    { name: "data-auto-2026-12-10.json", bytes: 10 },
    { name: "data-auto-2026-12-20.json", bytes: 10 },
    { name: "data-auto-2026-12-22.json", bytes: 10 },
    { name: "data-auto-2026-12-23.json", bytes: 10 },
    { name: "data-auto-2026-12-24.json", bytes: 10 },
    { name: "data-before-import.json", bytes: 400 },
  ];
  const plan = disposableEntries(entries)
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(plan, [
    "data-auto-2026-12-01.json",
    "data-auto-2026-12-10.json",
    "data-auto-2026-12-20.json",
    "data.corrupt-1.json",
    "data.json.tmp",
  ]);
  assert.equal(disposableEntries(entries, KEEP_AUTO).length, 5);
  // A manual before-import snapshot and the live files are never disposed of.
  assert.ok(!plan.includes("data-before-import.json"));
  assert.ok(!plan.includes("data.json"));
  assert.ok(!plan.includes("data.json.bak"));
});

test("keeps every auto snapshot while the limit is not reached", () => {
  const entries = [
    { name: "data-auto-2026-12-23.json", bytes: 10 },
    { name: "data-auto-2026-12-24.json", bytes: 10 },
  ];
  assert.deepEqual(disposableEntries(entries), []);
});

test("formats byte sizes in readable units", () => {
  assert.equal(formatBytes(0), "0 بايت");
  assert.equal(formatBytes(512), "512 بايت");
  assert.equal(formatBytes(2048), "2.0 ك.ب");
  assert.equal(formatBytes(5 * 1024 * 1024), "5.00 م.ب");
  assert.equal(formatBytes(-5), "0 بايت");
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
if (failed) process.exit(1);
