import assert from 'node:assert/strict';
import {
  SCHEMA_VERSION,
  empty,
  inspectState,
  mapLegacyRows,
  migrateLegacy,
  normalizeState,
} from '../src/state.js';
import { mergeContactsInto } from '../src/contact-merge.js';

const balance = (state, debtId) => {
  const debt = state.debts.find((item) => item.id === debtId);
  const paid = state.pays
    .filter((item) => item.d === debtId)
    .reduce((sum, item) => sum + item.a, 0);
  return debt.ao + paid;
};

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('merging contacts reassigns their debts and removes duplicates', () => {
  const state = {
    contacts: [
      { id: 1, n: 'أحمد' },
      { id: 2, n: 'سارة' },
      { id: 3, n: 'خالد' },
    ],
    debts: [
      { id: 10, c: 1, ao: 100 },
      { id: 11, c: 2, ao: 200 },
      { id: 12, c: 3, ao: 300 },
    ],
  };
  mergeContactsInto(state, 1, [2, 3]);
  assert.deepEqual(
    state.contacts.map((contact) => contact.id),
    [1],
  );
  assert.deepEqual(
    state.debts.map((debt) => [debt.id, debt.c]),
    [
      [10, 1],
      [11, 1],
      [12, 1],
    ],
  );
});

test('empty state has a schema version and defaults', () => {
  const state = empty();
  assert.equal(state.schemaVersion, SCHEMA_VERSION);
  assert.deepEqual(state.settings, { currency: 'SDG' });
  assert.deepEqual(state.contacts, []);
  assert.deepEqual(state.debts, []);
  assert.deepEqual(state.pays, []);
  assert.equal(state.nid, 1);
});

test('old JSON is normalized without changing settled, closed, or balances', () => {
  const old = {
    contacts: [{ id: 1, n: 'أحمد', phone: '123' }],
    debts: [
      { id: 2, c: 1, debtor: '1', ao: '1000', di: '2026-11-20', due: '2026-12-10', settled: '0' },
      { id: 3, c: 1, debtor: '0', ao: '500', di: '2026-12-01', settled: '1', closed: '2026-12-02' },
    ],
    pays: [{ id: 4, d: 2, a: '-200', dt: '2026-12-04', n: 'دفعة' }],
    nid: 1,
    settings: { lang: 'en' },
  };
  const state = normalizeState(old);
  assert.equal(state.schemaVersion, SCHEMA_VERSION);
  assert.equal(state.settings.lang, 'en');
  assert.equal(state.contacts[0].ph, '123');
  assert.equal(state.debts[0].settled, false);
  assert.equal(state.debts[1].settled, true);
  assert.equal(state.debts[1].closed, '2026-12-02');
  assert.equal(balance(state, 2), 800);
  assert.equal(balance(state, 3), 500);
  assert.equal(state.nid, 5);
});

test('legacy customers and transactions migrate without losing settings', () => {
  const legacy = {
    customers: [{ id: 5, n: 'سارة', ph: '456' }],
    tx: [
      { c: 5, a: 900, d: '2026-12-01', r: 'R1', n: 'بضاعة' },
      { c: 5, a: -200, d: '2026-12-02' },
    ],
    nid: 2,
    settings: { lang: 'ar' },
  };
  const migrated = migrateLegacy(legacy);
  assert.equal(migrated.settings.lang, 'ar');
  assert.equal(migrated.contacts[0].ph, '456');
  assert.equal(migrated.debts.length, 1);
  assert.equal(migrated.debts[0].debtor, 1);
  assert.equal(migrated.pays.length, 2);
  const state = normalizeState(legacy);
  assert.equal(state.nid, 9);
  assert.equal(balance(state, state.debts[0].id), 700);
});

test('legacy migration never reuses an existing customer id', () => {
  const migrated = migrateLegacy({
    customers: [{ id: 3, n: 'A' }],
    tx: [{ c: 3, a: 100, d: '2026-12-01' }],
    nid: 2,
  });
  const ids = [
    ...migrated.contacts.map((item) => item.id),
    ...migrated.debts.map((item) => item.id),
    ...migrated.pays.map((item) => item.id),
  ];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(migrated.debts[0].id, 4);
  assert.equal(migrated.pays[0].id, 5);
});

test('v8 rows map with defaults and warnings', () => {
  const { state, warnings } = mapLegacyRows({
    contacts: [
      { _id: 1, contact_uuid: 'c1', name: 'أحمد', phone: null },
      { _id: 2, contact_uuid: 'c1', name: 'مكرر' },
    ],
    debts: [
      { _id: 1, uuid: 'd1', contact_uuid: 'c1', description: 'بضاعة', amount_owed: '1000', date_incurred: '2026-11-20', date_due: '2026-13-40', debtor: '1', settled: '0' },
      { _id: 2, uuid: 'd2', contact_uuid: 'c1', description: 'مسدد', amount_owed: '500', date_incurred: '2026-12-01', debtor: '0', settled: '1', date_closed: '2026-12-02' },
      { _id: 3, uuid: 'd3', contact_uuid: 'missing', description: 'يتيم', amount_owed: '100' },
    ],
    payments: [
      { payment_id: 'p1', debt_id_fk: 'd1', payment_date: '2026-12-04', amount: '-200', description: 'دفعة', type: '3' },
      { payment_id: 'p2', debt_id_fk: 'missing', payment_date: '2026-12-04', amount: '50' },
      { payment_id: 'p3', debt_id_fk: 'd1', payment_date: '2026-12-04', amount: '0' },
    ],
  });
  assert.equal(warnings.duplicateContacts, 1);
  assert.equal(warnings.createdContacts, 1);
  assert.equal(warnings.orphanDebts, 0);
  assert.equal(warnings.orphanPayments, 1);
  assert.equal(warnings.skippedPayments, 1);
  assert.equal(warnings.invalidDates, 1);
  assert.equal(state.contacts.length, 2);
  assert.equal(state.debts.length, 3);
  assert.equal(state.debts[0].settled, false);
  assert.equal(state.debts[1].settled, true);
  assert.equal(state.debts[1].closed, '2026-12-02');
  assert.equal(balance(state, state.debts[0].id), 800);
  assert.equal(state.debts[2].c, state.contacts[1].id);
  assert.equal(balance(state, state.debts[2].id), 100);
  assert.equal(state.pays[0].ty, 3);
});

test('v8 rows recover missing contacts, true flags, formatted amounts, and paid balances', () => {
  const { state, warnings } = mapLegacyRows({
    contacts: [],
    debts: [
      {
        _id: 7,
        uuid: 'd7',
        name: 'خالد',
        amount_owed: '1,000.50',
        amount_paid: '200',
        debtor: 'true',
        settled: 'false',
        date_incurred: '2026-12-01',
      },
      {
        _id: 8,
        uuid: 'd8',
        name: 'خالد',
        amount_owed: '500',
        balance: '0',
        debtor: 'false',
        settled: 'true',
        date_closed: '2026-12-05',
      },
    ],
    payments: [],
  });
  assert.equal(warnings.createdContacts, 1);
  assert.equal(warnings.syntheticPayments, 2);
  assert.equal(state.contacts.length, 1);
  assert.equal(state.contacts[0].n, 'خالد');
  assert.equal(state.debts.length, 2);
  assert.equal(state.debts[0].debtor, 1);
  assert.equal(state.debts[1].debtor, 0);
  assert.equal(state.debts[0].ao, 1000.5);
  assert.equal(balance(state, state.debts[0].id), 800.5);
  assert.equal(balance(state, state.debts[1].id), 0);
  assert.equal(state.debts[1].settled, true);
});

test('legacy payments can reference a debt numeric row id', () => {
  const { state } = mapLegacyRows({
    contacts: [{ _id: 1, contact_uuid: 'c1', name: 'A' }],
    debts: [
      {
        _id: 10,
        uuid: 'd10',
        contact_uuid: 'c1',
        amount_owed: '100',
        debtor: '1',
      },
    ],
    payments: [
      { payment_id: 'p10', debt_id_fk: '10', amount: '-40', type: '3' },
    ],
  });
  assert.equal(state.debts.length, 1);
  assert.equal(state.debts[0].debtor, 1);
  assert.equal(balance(state, state.debts[0].id), 60);
});

test('integrity report finds duplicates, orphans, settled balances, and dates', () => {
  const issues = inspectState({
    contacts: [{ id: 1, n: 'A' }, { id: 1, n: 'B' }],
    debts: [
      { id: 2, c: 1, debtor: 1, ao: 100, settled: true, due: '2026-13-40' },
      { id: 2, c: 9, debtor: 1, ao: 50, settled: false, due: '2026-12-01' },
    ],
    pays: [{ id: 3, d: 99, a: 10, dt: 'bad' }],
  });
  const types = issues.map((issue) => issue.type);
  assert.deepEqual(types.sort(), [
    'duplicateIds',
    'invalidDates',
    'missingContacts',
    'orphanPayments',
    'settledWithBalance',
  ]);
  const byType = Object.fromEntries(issues.map((issue) => [issue.type, issue]));
  assert.equal(
    byType.duplicateIds.items.filter((item) => item.kind === 'contact').length,
    2,
  );
  assert.equal(byType.orphanPayments.items[0].missingDebtId, 99);
  assert.equal(byType.missingContacts.items[0].missingContactId, 9);
  assert.notEqual(byType.settledWithBalance.items[0].balance, 0);
  assert.ok(
    byType.invalidDates.items.some(
      (item) => item.field === 'due' && item.value === '2026-13-40',
    ),
  );
  assert.ok(
    byType.invalidDates.items.some(
      (item) => item.kind === 'payment' && item.field === 'dt',
    ),
  );
});

test('a clean settled debt passes the integrity check', () => {
  const state = normalizeState({
    contacts: [{ id: 1, n: 'A' }],
    debts: [{ id: 2, c: 1, debtor: 1, ao: 300, settled: true, closed: '2026-12-01' }],
    pays: [{ id: 3, d: 2, a: -300, dt: '2026-12-01' }],
  });
  assert.deepEqual(inspectState(state), []);
  assert.equal(balance(state, 2), 0);
});

test('normalization assigns missing ids above every existing numeric id', () => {
  const state = normalizeState({
    contacts: [{ id: 'x', n: 'A' }, { id: 2, n: 'B' }],
    debts: [{ id: 3, c: 2, ao: 10 }],
    pays: [{ id: 4, d: 3, a: -10 }],
    nid: 1,
  });
  const ids = [
    ...state.contacts.map((item) => item.id),
    ...state.debts.map((item) => item.id),
    ...state.pays.map((item) => item.id),
  ];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(state.contacts[0].id, 5);
  assert.equal(state.nid, 6);
});

test('normalization is idempotent', () => {
  const once = normalizeState({
    contacts: [{ id: 1, n: 'A', phone: '1' }],
    debts: [{ id: 2, c: 1, debtor: '0', ao: '10' }],
    pays: [{ id: 3, d: 2, a: '10' }],
    nid: 1,
  });
  assert.deepEqual(normalizeState(once), once);
});

test('payment timestamps survive v8 import and normalization', () => {
  const when = '2026-12-04T14:35:00.000Z';
  const stamp = String(new Date(when).getTime());
  const { state } = mapLegacyRows({
    contacts: [{ _id: 1, contact_uuid: 'c1', name: 'A' }],
    debts: [
      {
        _id: 10,
        uuid: 'd10',
        contact_uuid: 'c1',
        amount_owed: '100',
        debtor: '1',
      },
    ],
    payments: [
      { payment_id: 'p10', debt_id_fk: 'd10', payment_date: stamp, amount: '-40' },
    ],
  });
  assert.equal(state.pays[0].dt, new Date(when).toISOString().slice(0, 10));
  assert.equal(state.pays[0].at, when);
  const normalized = normalizeState(state);
  assert.equal(normalized.pays[0].at, when);
  assert.equal(normalized.pays[0].dt, state.pays[0].dt);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
