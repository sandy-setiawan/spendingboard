import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  addCategory,
  addTransaction,
  deleteCategory,
  deleteTransaction,
  expenseTotal,
  exportBackup,
  getMonthlyBudget,
  listCategories,
  listMonths,
  listTransactions,
  restoreBackup,
  setSetting,
  updateTransaction,
} from '../src/db/repo';
import { parseBackup } from '../src/lib/backup';
import { openTestDb } from './helpers';

const TODAY = '2027-01-15';
const lunch = { categoryId: 1, amount: 25_000, note: '  makan siang ', date: TODAY };

test('12 kategori pengeluaran, 5 pemasukan, "Lainnya" di akhir', async () => {
  const { db } = await openTestDb();
  const categories = await listCategories(db);
  assert.equal(categories.filter((c) => c.type === 'expense').length, 12);
  assert.equal(categories.filter((c) => c.type === 'income').length, 5);
  assert.equal(categories.filter((c) => c.type === 'expense').at(-1)?.name, 'Lainnya');
});

test('data tetap ada setelah database ditutup dan dibuka lagi', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'spendingboard-'));
  const path = join(folder, 'test.db');
  const first = await openTestDb(path);
  await addTransaction(first.db, lunch, TODAY);
  first.close();
  const second = await openTestDb(path);
  const [saved] = await listTransactions(second.db, TODAY, TODAY);
  assert.equal(saved.amount, 25_000);
  assert.equal(saved.note, 'makan siang');
  assert.equal(saved.type, 'expense');
  second.close();
  rmSync(folder, { recursive: true });
});

test('isian tidak sah ditolak', async () => {
  const { db } = await openTestDb();
  await assert.rejects(addTransaction(db, { ...lunch, amount: 0 }, TODAY), /lebih dari 0/);
  await assert.rejects(addTransaction(db, { ...lunch, amount: 1.5 }, TODAY), /lebih dari 0/);
  await assert.rejects(addTransaction(db, { ...lunch, categoryId: 0 }, TODAY), /kategori/);
  await assert.rejects(addTransaction(db, { ...lunch, date: '2027-01-16' }, TODAY), /masa depan/);
  await assert.rejects(addTransaction(db, { ...lunch, note: 'x'.repeat(101) }, TODAY), /100/);
  await assert.rejects(addTransaction(db, { ...lunch, categoryId: 999 }, TODAY));
  assert.equal((await listTransactions(db, '2027-01-01', '2027-01-31')).length, 0);
});

test('ubah dan hapus langsung mengubah total; terbaru lebih dulu', async () => {
  const { db } = await openTestDb();
  const first = await addTransaction(db, lunch, TODAY);
  const second = await addTransaction(db, { ...lunch, amount: 10_000 }, TODAY);
  await addTransaction(db, { ...lunch, categoryId: 13, amount: 1_000_000 }, TODAY);
  assert.equal(await expenseTotal(db, TODAY, TODAY), 35_000);
  await updateTransaction(db, first, { ...lunch, amount: 40_000 }, TODAY);
  assert.equal(await expenseTotal(db, TODAY, TODAY), 50_000);
  await deleteTransaction(db, second);
  assert.equal(await expenseTotal(db, TODAY, TODAY), 40_000);
  const list = await listTransactions(db, TODAY, TODAY);
  assert.deepEqual(list.map((t) => t.type), ['income', 'expense']);
  assert.deepEqual(await listMonths(db), [{ month: '2027-01', count: 2 }]);
});

test('kategori buatan: nama unik, tidak bisa dihapus saat dipakai', async () => {
  const { db } = await openTestDb();
  await addCategory(db, { name: 'Kucing', type: 'expense', isFixed: false });
  await assert.rejects(addCategory(db, { name: 'kucing', type: 'expense', isFixed: false }), /sudah ada/);
  const custom = (await listCategories(db)).find((c) => c.name === 'Kucing')!;
  const id = await addTransaction(db, { ...lunch, categoryId: custom.id }, TODAY);
  await assert.rejects(deleteCategory(db, custom.id), /masih dipakai/);
  await assert.rejects(deleteCategory(db, 1), /bawaan/);
  await deleteTransaction(db, id);
  await deleteCategory(db, custom.id);
  assert.equal((await listCategories(db)).length, 17);
});

test('cadangan bisa dipulihkan utuh di ponsel lain', async () => {
  const source = await openTestDb();
  await addCategory(source.db, { name: 'Kucing', type: 'expense', isFixed: true });
  await addTransaction(source.db, lunch, TODAY);
  await addTransaction(source.db, { ...lunch, categoryId: 18, note: null }, TODAY);
  await setSetting(source.db, 'monthly_budget', '2000000');
  const json = JSON.stringify(await exportBackup(source.db, '2027-01-15T00:00:00Z'));

  const target = await openTestDb();
  await addTransaction(target.db, { ...lunch, amount: 1 }, TODAY);
  await restoreBackup(target.db, parseBackup(json));

  assert.deepEqual(
    await listTransactions(target.db, TODAY, TODAY),
    await listTransactions(source.db, TODAY, TODAY),
  );
  assert.deepEqual(await listCategories(target.db), await listCategories(source.db));
  assert.equal(await getMonthlyBudget(target.db), 2_000_000);
});

test('file cadangan rusak ditolak, dan pemulihan gagal tidak menghapus data lama', async () => {
  const { db } = await openTestDb();
  await addTransaction(db, lunch, TODAY);
  const good = await exportBackup(db, '');
  const broken = (change: object) => JSON.stringify({ ...good, ...change });

  assert.throws(() => parseBackup('bukan json'), /bukan JSON/);
  assert.throws(() => parseBackup('{"app":"lain"}'), /bukan cadangan/);
  assert.throws(() => parseBackup(broken({ version: 2 })), /versi/);
  assert.throws(
    () => parseBackup(broken({ transactions: [{ ...good.transactions[0], amount: -1 }] })),
    /nominal/,
  );
  assert.throws(
    () => parseBackup(broken({ transactions: [{ ...good.transactions[0], categoryId: 99 }] })),
    /kategori/,
  );

  // Lolos parser tetapi gagal di database (id ganda): harus dibatalkan seluruhnya.
  const duplicated = { ...good, transactions: [...good.transactions, ...good.transactions] };
  await assert.rejects(restoreBackup(db, duplicated));
  assert.equal((await listTransactions(db, TODAY, TODAY)).length, 1);
});
