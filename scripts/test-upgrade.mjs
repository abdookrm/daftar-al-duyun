import assert from "node:assert/strict";
import fs from "node:fs";
import { inspectState, normalizeState } from "../src/state.js";

const fixture = JSON.parse(
  fs.readFileSync(new URL("../screenshots/demo-store.json", import.meta.url)),
);

const before = {
  contacts: fixture.contacts.length,
  debts: fixture.debts.length,
  pays: fixture.pays.length,
  nid: fixture.nid,
};
const normalized = normalizeState(fixture);
assert.equal(normalized.contacts.length, before.contacts);
assert.equal(normalized.debts.length, before.debts);
assert.equal(normalized.pays.length, before.pays);
assert.equal(normalized.nid, before.nid);
assert.deepEqual(inspectState(fixture), []);
assert.equal(normalized.settings.currency, fixture.settings.currency);

const legacy = { ...fixture, schemaVersion: undefined, settings: undefined };
const upgraded = normalizeState(legacy);
assert.equal(upgraded.schemaVersion, normalized.schemaVersion);
assert.equal(upgraded.contacts.length, before.contacts);
assert.equal(upgraded.debts.length, before.debts);
assert.equal(upgraded.pays.length, before.pays);
assert.equal(upgraded.settings.currency, "SDG");
console.log(
  `ok - 1.3.7 fixture upgrades cleanly (${before.contacts} contacts, ${before.debts} debts, ${before.pays} payments)`,
);
