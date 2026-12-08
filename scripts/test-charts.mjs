import assert from 'node:assert/strict';
import {
  buildDailySeries,
  buildWeekSeries,
  buildMonthSeries,
  buildMonthWeekSeries,
  buildYearSeries,
} from '../src/charts.js';

const debts = [
  { id: 1, debtor: 1, ao: 1000, di: '2026-12-01' },
  { id: 2, debtor: 0, ao: 500, di: '2026-12-01' },
];
const pays = [{ id: 3, d: 1, a: -200, dt: '2026-12-05' }];

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('week has seven daily bars ending today', () => {
  const series = buildDailySeries(debts, pays, 7, new Date(2026, 11, 7));
  assert.equal(series.length, 7);
  assert.equal(series[0].date, '2026-12-01');
  assert.equal(series[0].to, 1000);
  assert.equal(series[0].by, 500);
  assert.equal(series[0].toPct, 67);
  assert.equal(series[0].byPct, 33);
  assert.equal(series[4].date, '2026-12-05');
  assert.equal(series[4].to, 800);
  assert.equal(series[6].date, '2026-12-07');
  assert.equal(series[6].to, 800);
});

test('week starts on Saturday and uses seven days', () => {
  const series = buildWeekSeries(debts, pays, new Date(2026, 11, 7));
  assert.equal(series.length, 7);
  assert.equal(series[0].date, '2026-12-05');
  assert.equal(series[0].weekday, 6);
  assert.equal(series[2].date, '2026-12-07');
  assert.equal(series[2].weekday, 1);
  assert.equal(series[6].date, '2026-12-11');
  assert.equal(series[6].weekday, 5);
  assert.equal(series[2].to, 800);
  assert.equal(series[2].by, 500);
  assert.equal(series[3].to, 0);
  assert.equal(series[3].by, 0);
});

test('month uses the full calendar month', () => {
  const series = buildMonthSeries(debts, pays, new Date(2026, 11, 7));
  assert.equal(series.length, 31);
  assert.equal(series[0].date, '2026-12-01');
  assert.equal(series[30].date, '2026-12-31');
  assert.equal(series[30].to, 0);
  assert.equal(series[30].by, 0);
  assert.equal(series[6].to, 800);
  assert.equal(series[6].by, 500);
});

test('year has twelve month bars and respects debt start dates', () => {
  const series = buildYearSeries(
    debts,
    pays,
    new Date(2026, 11, 7),
    ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  );
  assert.equal(series.length, 12);
  assert.equal(series[0].to, 0);
  assert.equal(series[11].label, 'D');
  assert.equal(series[11].to, 800);
  assert.equal(series[11].by, 500);
});


test('cash flow includes new debts, payments, and settled accounts', () => {
  const flowDebts = [
    { id: 10, debtor: 1, ao: 1000, di: '2026-12-01', settled: true },
    { id: 11, debtor: 0, ao: 500, di: '2026-12-02' },
  ];
  const flowPays = [
    { id: 20, d: 10, a: 200, dt: '2026-12-05' },
    { id: 21, d: 11, a: -200, dt: '2026-12-06' },
  ];
  const series = buildDailySeries(
    flowDebts,
    flowPays,
    6,
    new Date(2026, 11, 6),
  );
  assert.equal(series[0].newTo, 1000);
  assert.equal(series[0].cashOut, 1000);
  assert.equal(series[1].newBy, 500);
  assert.equal(series[1].cashIn, 500);
  assert.equal(series[4].payIn, 200);
  assert.equal(series[4].cashIn, 200);
  assert.equal(series[5].payOut, 200);
  assert.equal(series[5].cashOut, 200);
  assert.equal(series[5].txCount, 1);
});

test('month chart groups days into readable weekly buckets', () => {
  const series = buildMonthWeekSeries(debts, pays, new Date(2026, 11, 7));
  assert.equal(series.length, 5);
  assert.equal(series[0].label, '1-7');
  assert.equal(series[4].label, '29-31');
  assert.equal(series[0].to, 800);
  assert.equal(series[0].by, 500);
  assert.equal(series[0].newTo, 1000);
  assert.equal(series[0].newBy, 500);
  assert.equal(series[0].payOut, 200);
  assert.equal(series[0].current, true);
  assert.equal(series[1].to, 0);
  assert.equal(series[1].by, 0);
  assert.equal(series[4].to, 0);
  assert.equal(series[4].by, 0);
});

test('future months stay empty instead of repeating the current balance', () => {
  const series = buildYearSeries(
    [{ id: 30, debtor: 1, ao: 1000, di: '2026-01-01' }],
    [],
    new Date(2026, 5, 15),
    ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  );
  assert.equal(series[5].to, 1000);
  assert.equal(series[6].to, 0);
  assert.equal(series[11].to, 0);
  assert.equal(series[11].by, 0);
});

test('invalid dates do not create phantom balances', () => {
  const series = buildDailySeries(
    [{ id: 1, debtor: 1, ao: 100, di: '2026-02-30' }],
    [{ id: 2, d: 1, a: -10, dt: 'bad-date' }],
    1,
    new Date(2026, 11, 7),
  );
  assert.equal(series[0].to, 100);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`not ok - ${name}`);
    console.log(error);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exitCode = failed ? 1 : 0;
