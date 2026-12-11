import assert from 'node:assert/strict';
import {
  buildChartPeriods,
  buildDailySeries,
  buildWeekSeries,
  buildMonthSeries,
  buildYearSeries,
  chartDataRange,
} from '../src/charts.js';
import {
  areaPath,
  compactNumber,
  percentChange,
  smoothPath,
} from '../src/ui/chartMath.js';
import {
  chartIndexAt,
  chartLabelLeft,
  chartLabelSlot,
  chartPlotMetrics,
  chartPointX,
} from '../src/ui/chartLayout.js';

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
  assert.equal(series[6].to, 0);
  assert.equal(series[6].by, 0);
  assert.equal(series[6].toPct, 0);
  assert.equal(series[6].byPct, 0);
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
  assert.equal(series[2].to, 0);
  assert.equal(series[2].by, 0);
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
  assert.equal(series[6].to, 0);
  assert.equal(series[6].by, 0);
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
    { id: 21, d: 11, a: 200, dt: '2026-12-06' },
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
  assert.equal(series[4].payOut, 200);
  assert.equal(series[4].cashOut, 200);
  assert.equal(series[5].payIn, 200);
  assert.equal(series[5].cashIn, 200);
  assert.equal(series[5].txCount, 1);
});

test('negative payments follow the debt side', () => {
  const series = buildDailySeries(
    [
      { id: 12, debtor: 1, ao: 1000, di: '2026-11-01' },
      { id: 13, debtor: 0, ao: 500, di: '2026-11-01' },
    ],
    [
      { id: 22, d: 12, a: -200, dt: '2026-12-01' },
      { id: 23, d: 13, a: -200, dt: '2026-12-02' },
    ],
    2,
    new Date(2026, 11, 2),
  );
  assert.equal(series[0].payIn, 200);
  assert.equal(series[0].cashIn, 200);
  assert.equal(series[0].payOut, 0);
  assert.equal(series[1].payOut, 200);
  assert.equal(series[1].cashOut, 200);
  assert.equal(series[1].payIn, 0);
});

test('payments with only an ISO timestamp still appear in charts', () => {
  const series = buildDailySeries(
    [{ id: 14, debtor: 1, ao: 500, di: '2026-11-01' }],
    [{ id: 24, d: 14, a: -50, at: '2026-12-05T10:00:00.000Z' }],
    2,
    new Date(2026, 11, 6),
  );
  assert.equal(series[0].payIn, 50);
  const range = chartDataRange([], [
    { id: 25, d: 14, a: -50, at: '2026-12-05T10:00:00.000Z' },
  ]);
  assert.equal(range.min.toISOString().slice(0, 10), '2026-12-05');
  assert.equal(range.max.toISOString().slice(0, 10), '2026-12-05');
});

test('chart data range follows debts and payments', () => {
  const range = chartDataRange(debts, pays);
  assert.equal(range.min.toISOString().slice(0, 10), '2026-12-01');
  assert.equal(range.max.toISOString().slice(0, 10), '2026-12-05');
});

test('week periods cover the recorded range and end at the latest week', () => {
  const periods = buildChartPeriods(
    debts,
    pays,
    'week',
    new Date(2026, 11, 7),
  );
  assert.equal(periods.length, 2);
  assert.equal(periods[0].start.toISOString().slice(0, 10), '2026-11-28');
  assert.equal(periods[1].start.toISOString().slice(0, 10), '2026-12-05');
  assert.equal(periods[1].current, true);
  assert.equal(periods[0].anchor.getDate(), 4);
});

test('month periods use calendar days and can move across months', () => {
  const single = buildChartPeriods(
    debts,
    pays,
    'month',
    new Date(2026, 11, 7),
  );
  assert.equal(single.length, 1);
  assert.equal(single[0].start.getMonth(), 11);
  assert.equal(single[0].current, true);
  const series = buildMonthSeries(debts, pays, single[0].anchor);
  assert.equal(series.length, 31);
  assert.equal(series[0].date, '2026-12-01');
  assert.equal(series[30].date, '2026-12-31');
});

test('year periods span the recorded years', () => {
  const periods = buildChartPeriods(
    [{ id: 1, debtor: 1, ao: 100, di: '2025-01-15' }],
    [{ id: 2, d: 1, a: -10, dt: '2026-12-05' }],
    'year',
    new Date(2026, 11, 7),
  );
  assert.equal(periods.length, 2);
  assert.equal(periods[0].start.getFullYear(), 2025);
  assert.equal(periods[1].start.getFullYear(), 2026);
  assert.equal(periods[1].current, true);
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
  assert.equal(series[0].to, 0);
  assert.equal(series[0].by, 0);
  assert.equal(series[0].toPct, 0);
});

test('periods stop at the current day even when future data exists', () => {
  const future = [
    { id: 40, debtor: 1, ao: 100, di: '2027-01-15' },
  ];
  const periods = buildChartPeriods(
    future,
    [],
    'month',
    new Date(2026, 11, 7),
  );
  assert.equal(periods.length, 1);
  assert.equal(periods[0].start.getMonth(), 11);
  assert.equal(periods[0].current, true);
});

test('empty days report zero balances and percentages', () => {
  const series = buildMonthSeries(
    [{ id: 1, debtor: 1, ao: 1000, di: '2026-12-01' }],
    [],
    new Date(2026, 11, 7),
  );
  assert.equal(series[0].to, 1000);
  assert.equal(series[0].toPct, 100);
  assert.equal(series[1].to, 0);
  assert.equal(series[1].by, 0);
  assert.equal(series[1].toPct, 0);
  assert.equal(series[1].byPct, 0);
});


test('written-off debts stop contributing to balances and new debt totals', () => {
  const series = buildYearSeries(
    [
      {
        id: 50,
        debtor: 1,
        ao: 1000,
        di: '2026-12-01',
        writeOff: { date: '2026-12-03', reason: 'تعذر التحصيل' },
      },
      { id: 51, debtor: 1, ao: 10, di: '2026-12-01' },
    ],
    [],
    new Date(2026, 11, 4),
    ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'],
  );
  assert.equal(series[11].to, 10);
  assert.equal(series[11].newTo, 10);
});

test('stock chart paths stay inside the supplied points', () => {
  const points = [
    { x: 0, y: 20 },
    { x: 10, y: 8 },
    { x: 20, y: 14 },
  ];
  const line = smoothPath(points);
  assert.match(line, /^M 0 20 C /);
  assert.ok(line.endsWith('20 14'));
  const area = areaPath(points, 30);
  assert.ok(area.startsWith(line));
  assert.ok(area.endsWith('L 0 30 Z'));
  assert.equal(areaPath([{ x: 0, y: 1 }], 30), '');
});

test('stock chart helpers format changes and compact axis values', () => {
  assert.equal(percentChange(110, 100), 10);
  assert.equal(percentChange(90, 100), -10);
  assert.equal(percentChange(10, 0), null);
  assert.equal(compactNumber(9500), '9,500');
  assert.equal(compactNumber(12500), '13K');
  assert.equal(compactNumber(-1200000), '-1.2M');
});

test('chart layout keeps every day point inside its virtual column', () => {
  const layout = chartPlotMetrics({
    width: 320,
    count: 31,
    left: 8,
    right: 44,
    minGap: 26,
  });
  assert.equal(layout.contentWidth, 832);
  assert.equal(layout.plotWidth, 780);
  const slot = chartLabelSlot({ count: 31, plotWidth: layout.plotWidth });
  assert.equal(slot, 26);
  for (let index = 0; index < 31; index += 1) {
    const x = chartPointX({
      index,
      count: 31,
      left: 8,
      plotWidth: layout.plotWidth,
    });
    const left = chartLabelLeft({ x, slot, contentWidth: layout.contentWidth });
    assert.ok(left >= 0 && left + slot <= layout.contentWidth);
    assert.equal(
      chartIndexAt({
        x: x - 8,
        count: 31,
        left: 0,
        plotWidth: layout.plotWidth,
      }),
      index,
    );
  }
});

test('chart layout does not shrink below the card width for short series', () => {
  const layout = chartPlotMetrics({
    width: 320,
    count: 7,
    left: 8,
    right: 44,
    minGap: 38,
  });
  assert.equal(layout.contentWidth, 320);
  assert.equal(layout.plotWidth, 268);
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
