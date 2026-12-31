import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysInMonth, isLastDayOfMonth, isValidDateKey, monthGrid } from '../src/lib/date';
import { uniqueName } from '../src/lib/filename';
import { formatAmountInput, formatRupiah, parseAmount } from '../src/lib/money';
import { buildReportHtml, reportAvailability, reportFileName } from '../src/lib/report';
import { tx } from './helpers';

test('Februari tahun kabisat berakhir di tanggal 29', () => {
  assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(daysInMonth('2027-02'), 28);
  assert.equal(isLastDayOfMonth('2028-02-28'), false);
  assert.equal(isLastDayOfMonth('2028-02-29'), true);
  assert.equal(isValidDateKey('2027-02-29'), false);
});

test('grid kalender mulai Senin', () => {
  const cells = monthGrid('2027-01'); // 1 Januari 2027 hari Jumat
  assert.equal(cells.indexOf('2027-01-01'), 4);
  assert.equal(cells.length % 7, 0);
});

test('nominal Rupiah dengan pemisah ribuan', () => {
  assert.equal(formatAmountInput('25000'), '25.000');
  assert.equal(formatAmountInput('0'), '');
  assert.equal(parseAmount('1.250.000'), 1_250_000);
  assert.equal(formatRupiah(-5000), '−Rp5.000');
});

test('laporan bulan berjalan hanya di hari terakhir, bulan lampau kapan saja', () => {
  assert.equal(reportAvailability('2027-01', '2027-01-30', 3).available, false);
  assert.equal(reportAvailability('2027-01', '2027-01-31', 3).available, true);
  assert.equal(reportAvailability('2026-12', '2027-01-15', 3).available, true);
  assert.equal(reportAvailability('2026-12', '2027-01-15', 0).available, false);
  assert.equal(reportFileName('2027-01'), 'Laporan-Keuangan-2027-01.pdf');
});

test('isi PDF: total sama dengan Statistik, urut tanggal, catatan di-escape', () => {
  const rows = [tx('2027-01-09', 70_000), tx('2027-01-02', 30_000), tx('2027-01-01', 500_000, 13)];
  rows[0].note = '<b>kopi & roti</b>';
  const html = buildReportHtml('2027-01', [...rows, tx('2027-02-01', 999)], '2027-01-31');
  assert.ok(html.includes('−Rp100.000'));
  assert.ok(html.includes('+Rp500.000'));
  assert.ok(html.includes('Rp400.000'));
  assert.ok(html.includes('&lt;b&gt;kopi &amp; roti&lt;/b&gt;'));
  assert.ok(!html.includes('<b>kopi'));
  assert.ok(html.indexOf('2 Januari 2027') < html.indexOf('9 Januari 2027'));
  assert.ok(!html.includes('Rp999'));
});

test('file bernama sama diberi nomor, tidak ditimpa', () => {
  assert.equal(uniqueName('a.pdf', new Set()), 'a.pdf');
  assert.equal(uniqueName('a.pdf', new Set(['a.pdf', 'a (1).pdf'])), 'a (2).pdf');
});
