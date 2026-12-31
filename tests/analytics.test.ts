import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyze, monthPeriod, weekPeriod } from '../src/lib/analytics';
import { budgetLevel, crossedThreshold } from '../src/lib/budget';
import { tx } from './helpers';

const RENT = 3;
const FOOD = 1;
const TRANSPORT = 2;
const SALARY = 13;

test('proyeksi mengikuti contoh PRD: sewa tidak ikut digandakan', () => {
  const result = analyze(
    [tx('2027-01-01', 800_000, RENT), tx('2027-01-05', 500_000, FOOD)],
    monthPeriod('2027-01', '2027-01-10'),
  );
  assert.equal(result.projection, 2_350_000);
  assert.equal(result.averageDaily, 130_000);
});

test('proyeksi baru muncul mulai tanggal 7 dan tidak untuk bulan lampau', () => {
  const data = [tx('2027-01-02', 100_000)];
  assert.equal(analyze(data, monthPeriod('2027-01', '2027-01-06')).projection, null);
  assert.notEqual(analyze(data, monthPeriod('2027-01', '2027-01-07')).projection, null);
  assert.equal(analyze(data, monthPeriod('2027-01', '2027-02-10')).projection, null);
});

test('banding bulan lalu memakai rentang tanggal yang sama', () => {
  const data = [
    tx('2026-12-05', 100_000),
    tx('2026-12-20', 900_000), // di luar rentang 1–10
    tx('2027-01-03', 150_000),
  ];
  assert.equal(analyze(data, monthPeriod('2027-01', '2027-01-10')).change, 50);
});

test('rentang pembanding dipotong di akhir bulan yang lebih pendek', () => {
  const period = monthPeriod('2027-03', '2027-03-31');
  assert.equal(period.previousThrough, '2027-02-28');
});

test('perbandingan disembunyikan dan rasio kosong bila data kurang', () => {
  const result = analyze([tx('2027-01-03', 50_000)], monthPeriod('2027-01', '2027-01-10'));
  assert.equal(result.change, null);
  assert.equal(result.expenseRatio, null);
  assert.ok(result.insights.every((i) => i.kind !== 'overspend'));
});

test('temuan: porsi ≥40%, naik ≥20%, lebih besar dari pemasukan, tanggal terboros', () => {
  const result = analyze(
    [
      tx('2026-12-02', 100_000, TRANSPORT),
      tx('2027-01-01', 500_000, SALARY),
      tx('2027-01-02', 400_000, FOOD),
      tx('2027-01-04', 120_000, TRANSPORT),
      tx('2027-01-05', 480_000, RENT),
    ],
    monthPeriod('2027-01', '2027-01-10'),
  );
  const texts = result.insights.map((i) => i.text);
  assert.ok(texts.includes('Pengeluaran melebihi pemasukan sebesar Rp500.000.'));
  assert.ok(texts.includes('Makanan & Minuman mencapai 40% dari total pengeluaran.'));
  assert.ok(texts.includes('Tempat Tinggal mencapai 48% dari total pengeluaran.'));
  assert.ok(texts.includes('Transportasi naik 20% dibanding rentang yang sama bulan lalu.'));
  assert.ok(texts.includes('Tanggal paling boros: 5 Januari (Rp480.000).'));
  assert.equal(result.expenseRatio, 200);
  assert.deepEqual(result.totals, { income: 500_000, expense: 1_000_000, net: -500_000 });
});

test('minggu berjalan mulai Senin dan dibanding hari yang sama minggu lalu', () => {
  const period = weekPeriod('2026-12-31'); // Kamis
  assert.equal(period.start, '2026-12-28');
  assert.equal(period.end, '2027-01-03');
  assert.equal(period.elapsed, 4);
  assert.equal(period.previousStart, '2026-12-21');
  assert.equal(period.previousThrough, '2026-12-24');
  const result = analyze([tx('2026-12-22', 100_000), tx('2026-12-30', 80_000)], period);
  assert.equal(result.change, -20);
  assert.equal(result.averageDaily, 20_000);
  assert.equal(result.daily.length, 4);
});

test('ambang anggaran 80% dan 100%', () => {
  assert.equal(budgetLevel(799, 1000), 'ok');
  assert.equal(budgetLevel(800, 1000), 'warn');
  assert.equal(budgetLevel(1000, 1000), 'over');
  assert.equal(crossedThreshold(700, 850, 1000), true);
  assert.equal(crossedThreshold(850, 900, 1000), false);
  assert.equal(crossedThreshold(900, 1100, 1000), true);
});
