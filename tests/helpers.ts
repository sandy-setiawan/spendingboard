import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../src/db/schema';
import type { Db, SqlValue } from '../src/db/types';
import { BUILTIN_CATEGORIES } from '../src/lib/categories';
import type { Transaction } from '../src/lib/types';

/** Pengganti expo-sqlite untuk tes: query yang sama, mesin SQLite milik Node. */
export async function openTestDb(path = ':memory:') {
  const raw = new DatabaseSync(path);
  const db: Db = {
    async execAsync(source) {
      raw.exec(source);
    },
    async runAsync(source, ...params: SqlValue[]) {
      const result = raw.prepare(source).run(...params);
      return { lastInsertRowId: Number(result.lastInsertRowid), changes: Number(result.changes) };
    },
    async getAllAsync<T>(source: string, ...params: SqlValue[]) {
      return raw.prepare(source).all(...params).map((row) => ({ ...row })) as T[];
    },
    async getFirstAsync<T>(source: string, ...params: SqlValue[]) {
      const row = raw.prepare(source).get(...params);
      return row ? ({ ...row } as T) : null;
    },
    async withTransactionAsync(task) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (error) {
        raw.exec('ROLLBACK');
        throw error;
      }
    },
  };
  await migrate(db);
  return { db, close: () => raw.close() };
}

let nextId = 1;

/** Transaksi contoh; kategori mengikuti daftar bawaan. */
export function tx(date: string, amount: number, categoryId = 1): Transaction {
  const category = BUILTIN_CATEGORIES[categoryId - 1];
  return {
    id: nextId++,
    categoryId,
    amount,
    note: null,
    date,
    createdAt: `${date} 12:00:00`,
    categoryName: category.name,
    type: category.type,
    isFixed: category.isFixed,
  };
}
