import assert from "node:assert/strict";
import fc from "fast-check";
import {
  customerPath,
  isSafeId,
  ledgerPath,
  mergeCustomerFiles,
  needsUpload,
  newId,
} from "../src/ledger/ledger-core.js";

const safeId = fc.stringMatching(/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/);
const unsafeId = fc.oneof(
  fc.constant(""),
  fc.constant("../escape"),
  fc.constant("a/b"),
  fc.constant("-leading"),
  fc.stringMatching(/^[A-Za-z0-9_-]{81,}$/),
);

fc.assert(
  fc.property(safeId, (id) => {
    assert.equal(isSafeId(id), true);
    assert.equal(ledgerPath(id), `/ledgers/${id}`);
    assert.equal(customerPath(id, id), `/ledgers/${id}/customers/${id}.json`);
  }),
  { numRuns: 500 },
);

fc.assert(
  fc.property(unsafeId, (id) => {
    assert.equal(isSafeId(id), false);
  }),
  { numRuns: 200 },
);

fc.assert(
  fc.property(fc.constantFrom("l", "c", "d", "p"), (prefix) => {
    assert.equal(isSafeId(newId(prefix)), true);
  }),
  { numRuns: 100 },
);

const timestamp = fc.constantFrom(
  "2026-01-01T00:00:00Z",
  "2026-01-02T00:00:00Z",
  "2026-01-03T00:00:00Z",
);
const debt = fc.record({
  id: fc.stringMatching(/^d[0-9]{1,3}$/),
  amount: fc.integer({ min: 0, max: 1_000_000 }),
  updatedAt: timestamp,
});
const customer = fc.record({
  id: fc.constant("c1"),
  updatedAt: timestamp,
  debts: fc.uniqueArray(debt, { selector: (item) => item.id, maxLength: 20 }),
  payments: fc.constant([]),
});

fc.assert(
  fc.property(customer, customer, (local, remote) => {
    const { merged } = mergeCustomerFiles(local, remote);
    const expected = new Set(
      [...local.debts, ...remote.debts].map((item) => item.id),
    );
    assert.equal(merged.debts.length, expected.size);
    assert.deepEqual(new Set(merged.debts.map((item) => item.id)), expected);
  }),
  { numRuns: 300 },
);

fc.assert(
  fc.property(fc.string(), fc.string(), (localRev, remoteRev) => {
    assert.equal(
      needsUpload(localRev, remoteRev),
      localRev !== remoteRev || !remoteRev,
    );
  }),
  { numRuns: 200 },
);

console.log("LEDGER_PROPERTIES_OK");
