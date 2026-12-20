import assert from "node:assert/strict";
import {
  buildEffectiveExtensions,
  effectiveConfig,
  migrateExtensionSettings,
  migrateInstalledIds,
  unifiedCatalog,
} from "../src/extensions-unified.js";
import {
  createLedgerMeta,
  customerPath,
  isSafeId,
  ledgerMetaPath,
  ledgerPath,
  mergeCustomerFiles,
  newId,
  normalizeActiveLedger,
  normalizeLedgerMeta,
  tombstonePath,
} from "../src/ledger/ledger-core.js";

const catalog = [
  { id: "currency-usd", type: "currency", category: "currency" },
  { id: "currency-sdg", type: "currency", category: "currency" },
  { id: "currency-usdt-sdg-p2p", type: "currency", category: "currency" },
  { id: "crypto-major", type: "crypto", category: "crypto" },
];

const unified = unifiedCatalog(catalog);
assert.deepEqual(
  unified.map((item) => item.id),
  [
    "currency-rates",
    "crypto-markets",
    "stock-markets",
    "market-indices",
    "commodity-markets",
  ],
);

assert.deepEqual(migrateInstalledIds(["currency-usd", "currency-sdg"]), [
  "currency-rates",
]);
assert.deepEqual(
  migrateInstalledIds(["currency-usdt-sdg-p2p-army", "crypto-major"]),
  ["currency-rates", "crypto-markets"],
);

const settings = migrateExtensionSettings({
  extensions: { installed: ["currency-usd", "currency-usdt-egp-p2p"] },
});
assert.deepEqual(settings.extensions.installed, ["currency-rates"]);

const rates = effectiveConfig(
  unified.find((item) => item.id === "currency-rates"),
  { extensions: { configs: { "currency-rates": { base: "SDG" } } } },
);
assert.equal(rates.base, "SDG");
assert.ok(!rates.symbols.includes("SDG"));
assert.ok(rates.symbols.includes("USD"));

const compare = effectiveConfig(
  unified.find((item) => item.id === "currency-rates"),
  {
    extensions: {
      configs: {
        "currency-rates": {
          source: "exchangerate-api",
          base: "SDG",
          quote: "SDG",
        },
      },
    },
  },
);
assert.equal(compare.base, "SDG");
assert.notEqual(compare.quote, "SDG");
assert.ok(compare.symbols.includes("USD"));

const p2p = effectiveConfig(
  unified.find((item) => item.id === "currency-rates"),
  {
    extensions: {
      configs: { "currency-rates": { source: "p2p-army", fiat: "egp" } },
    },
  },
);
assert.equal(p2p.source, "p2p-army");
assert.equal(p2p.fiat, "EGP");
assert.equal(p2p.base, "EGP");
assert.equal(p2p.quote, "USDT");
assert.equal(p2p.asset, "USDT");

const effective = buildEffectiveExtensions(catalog, settings);
assert.deepEqual(
  effective.map((item) => item.id),
  ["currency-rates"],
);

const ledgerId = newId("l");
const customerId = newId("c");
assert.ok(isSafeId(ledgerId));
assert.ok(isSafeId(customerId));
assert.equal(ledgerPath(ledgerId), `/ledgers/${ledgerId}`);
assert.equal(ledgerMetaPath(ledgerId), `/ledgers/${ledgerId}/meta.json`);
assert.equal(
  customerPath(ledgerId, customerId),
  `/ledgers/${ledgerId}/customers/${customerId}.json`,
);
assert.equal(
  tombstonePath(ledgerId, customerId),
  `/ledgers/${ledgerId}/tombstones/${customerId}.json`,
);
assert.throws(() => ledgerPath("../escape"), /Invalid ledgerId/);
assert.throws(() => customerPath(ledgerId, "a/b"), /Invalid customerId/);

const meta = createLedgerMeta({
  ledgerId,
  name: "دفتر العائلة",
  currency: "sdg",
  now: "2026-12-07T10:00:00Z",
  deviceId: "device-a",
});
assert.equal(meta.ledgerId, ledgerId);
assert.equal(meta.currency, "SDG");
assert.equal(normalizeLedgerMeta(meta).name, "دفتر العائلة");
assert.equal(normalizeLedgerMeta({ ledgerId: "../bad" }), null);

const active = normalizeActiveLedger({
  dropboxAccountId: "dbid:1",
  activeLedgerId: ledgerId,
  deviceId: "device-a",
});
assert.equal(active.activeLedgerId, ledgerId);
assert.equal(normalizeActiveLedger({ activeLedgerId: "../bad" }), null);

const merged = mergeCustomerFiles(
  {
    id: customerId,
    name: "أحمد",
    updatedAt: "2026-12-07T10:00:00Z",
    debts: [
      {
        id: "d1",
        amount: 500,
        updatedAt: "2026-12-07T10:00:00Z",
      },
    ],
    payments: [],
  },
  {
    id: customerId,
    name: "أحمد محمد",
    updatedAt: "2026-12-07T11:00:00Z",
    debts: [
      {
        id: "d1",
        amount: 500,
        updatedAt: "2026-12-07T11:00:00Z",
      },
      {
        id: "d2",
        amount: 200,
        updatedAt: "2026-12-07T11:00:00Z",
      },
    ],
    payments: [],
  },
);
assert.equal(merged.merged.name, "أحمد محمد");
assert.equal(merged.merged.debts.length, 2);
assert.equal(merged.conflicts.length, 0);

const conflict = mergeCustomerFiles(
  {
    id: customerId,
    updatedAt: "2026-12-07T10:00:00Z",
    debts: [{ id: "d1", amount: 500, updatedAt: "2026-12-07T10:00:00Z" }],
    payments: [],
  },
  {
    id: customerId,
    updatedAt: "2026-12-07T10:00:00Z",
    debts: [{ id: "d1", amount: 700, updatedAt: "2026-12-07T10:00:00Z" }],
    payments: [],
  },
);
assert.equal(conflict.conflicts.length, 1);
assert.equal(conflict.conflicts[0].kind, "debt");

console.log("LEDGER_CORE_OK");
