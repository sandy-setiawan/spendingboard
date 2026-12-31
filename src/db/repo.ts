import { BACKUP_APP, BACKUP_VERSION, type Backup } from '../lib/backup';
import { CATEGORY_NAME_MAX, isBuiltinCategory, NOTE_MAX } from '../lib/categories';
import { isValidDateKey, type DateKey, type MonthKey } from '../lib/date';
import type { Category, Transaction, TransactionInput, TxType } from '../lib/types';
import type { Db } from './types';

interface CategoryRow {
  id: number;
  name: string;
  type: TxType;
  is_fixed: number;
}

export async function listCategories(db: Db): Promise<Category[]> {
  // "Lainnya" bawaan selalu di urutan terakhir, setelah kategori buatan pengguna.
  const rows = await db.getAllAsync<CategoryRow>(
    `SELECT id, name, type, is_fixed FROM categories
     ORDER BY type, (name = 'Lainnya'), id`,
  );
  return rows.map(({ is_fixed, ...row }) => ({ ...row, isFixed: is_fixed === 1 }));
}

export async function addCategory(db: Db, input: Omit<Category, 'id'>): Promise<void> {
  const name = input.name.trim();
  if (!name) throw new Error('Nama kategori wajib diisi.');
  if (name.length > CATEGORY_NAME_MAX) {
    throw new Error(`Nama kategori maksimal ${CATEGORY_NAME_MAX} karakter.`);
  }
  const existing = await db.getFirstAsync(
    'SELECT id FROM categories WHERE lower(name) = lower(?) AND type = ?',
    name,
    input.type,
  );
  if (existing) throw new Error('Kategori dengan nama itu sudah ada.');
  await db.runAsync(
    'INSERT INTO categories (name, type, is_fixed) VALUES (?, ?, ?)',
    name,
    input.type,
    input.type === 'expense' && input.isFixed ? 1 : 0,
  );
}

export async function deleteCategory(db: Db, id: number): Promise<void> {
  if (isBuiltinCategory(id)) throw new Error('Kategori bawaan tidak bisa dihapus.');
  const used = await db.getFirstAsync('SELECT id FROM transactions WHERE category_id = ? LIMIT 1', id);
  if (used) throw new Error('Kategori ini masih dipakai transaksi.');
  await db.runAsync('DELETE FROM categories WHERE id = ?', id);
}

interface TransactionRow {
  id: number;
  category_id: number;
  amount: number;
  note: string | null;
  date: DateKey;
  created_at: string;
  name: string;
  type: TxType;
  is_fixed: number;
}

const SELECT_TRANSACTIONS = `
  SELECT t.id, t.category_id, t.amount, t.note, t.date, t.created_at, c.name, c.type, c.is_fixed
  FROM transactions t JOIN categories c ON c.id = t.category_id`;

const toTransaction = (row: TransactionRow): Transaction => ({
  id: row.id,
  categoryId: row.category_id,
  amount: row.amount,
  note: row.note,
  date: row.date,
  createdAt: row.created_at,
  categoryName: row.name,
  type: row.type,
  isFixed: row.is_fixed === 1,
});

/** Transaksi dalam rentang tanggal (inklusif), yang terbaru lebih dulu. */
export async function listTransactions(db: Db, from: DateKey, to: DateKey): Promise<Transaction[]> {
  const rows = await db.getAllAsync<TransactionRow>(
    `${SELECT_TRANSACTIONS} WHERE t.date BETWEEN ? AND ?
     ORDER BY t.date DESC, t.created_at DESC, t.id DESC`,
    from,
    to,
  );
  return rows.map(toTransaction);
}

export async function getTransaction(db: Db, id: number): Promise<Transaction | null> {
  const row = await db.getFirstAsync<TransactionRow>(`${SELECT_TRANSACTIONS} WHERE t.id = ?`, id);
  return row ? toTransaction(row) : null;
}

function cleanInput(input: TransactionInput, today: DateKey): TransactionInput {
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new Error('Nominal harus lebih dari 0.');
  }
  if (!input.categoryId) throw new Error('Pilih kategori.');
  if (!isValidDateKey(input.date)) throw new Error('Tanggal tidak valid.');
  if (input.date > today) throw new Error('Tanggal masa depan tidak bisa dicatat.');
  const note = input.note?.trim() || null;
  if (note && [...note].length > NOTE_MAX) throw new Error(`Catatan maksimal ${NOTE_MAX} karakter.`);
  return { ...input, note };
}

export async function addTransaction(db: Db, input: TransactionInput, today: DateKey): Promise<number> {
  const tx = cleanInput(input, today);
  const result = await db.runAsync(
    'INSERT INTO transactions (category_id, amount, note, date) VALUES (?, ?, ?, ?)',
    tx.categoryId,
    tx.amount,
    tx.note,
    tx.date,
  );
  return result.lastInsertRowId;
}

export async function updateTransaction(
  db: Db,
  id: number,
  input: TransactionInput,
  today: DateKey,
): Promise<void> {
  const tx = cleanInput(input, today);
  await db.runAsync(
    'UPDATE transactions SET category_id = ?, amount = ?, note = ?, date = ? WHERE id = ?',
    tx.categoryId,
    tx.amount,
    tx.note,
    tx.date,
    id,
  );
}

export async function deleteTransaction(db: Db, id: number): Promise<void> {
  await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
}

export async function expenseTotal(db: Db, from: DateKey, to: DateKey): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    `SELECT COALESCE(SUM(t.amount), 0) AS total
     FROM transactions t JOIN categories c ON c.id = t.category_id
     WHERE c.type = 'expense' AND t.date BETWEEN ? AND ?`,
    from,
    to,
  );
  return row?.total ?? 0;
}

export interface MonthCount {
  month: MonthKey;
  count: number;
}

/** Bulan yang punya transaksi, terbaru lebih dulu. */
export async function listMonths(db: Db): Promise<MonthCount[]> {
  return db.getAllAsync<MonthCount>(
    `SELECT substr(date, 1, 7) AS month, COUNT(*) AS count
     FROM transactions GROUP BY month ORDER BY month DESC`,
  );
}

export async function getSetting(db: Db, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(db: Db, key: string, value: string | null): Promise<void> {
  if (value === null) {
    await db.runAsync('DELETE FROM settings WHERE key = ?', key);
  } else {
    await db.runAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      key,
      value,
    );
  }
}

export async function getMonthlyBudget(db: Db): Promise<number | null> {
  const value = Number(await getSetting(db, 'monthly_budget'));
  return value > 0 ? value : null;
}

export async function exportBackup(db: Db, exportedAt: string): Promise<Backup> {
  const transactions = await db.getAllAsync<Backup['transactions'][number]>(
    `SELECT id, category_id AS categoryId, amount, note, date, created_at AS createdAt
     FROM transactions ORDER BY id`,
  );
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt,
    categories: await listCategories(db),
    transactions,
    monthlyBudget: await getMonthlyBudget(db),
  };
}

/** Mengganti seluruh data; bila ada yang gagal, data lama tetap utuh. */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM transactions; DELETE FROM categories;');
    for (const c of backup.categories) {
      await db.runAsync(
        'INSERT INTO categories (id, name, type, is_fixed) VALUES (?, ?, ?, ?)',
        c.id,
        c.name,
        c.type,
        c.isFixed ? 1 : 0,
      );
    }
    for (const t of backup.transactions) {
      await db.runAsync(
        'INSERT INTO transactions (id, category_id, amount, note, date, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        t.id,
        t.categoryId,
        t.amount,
        t.note,
        t.date,
        t.createdAt,
      );
    }
    await setSetting(db, 'monthly_budget', backup.monthlyBudget?.toString() ?? null);
  });
}
