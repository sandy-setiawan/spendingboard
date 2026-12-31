import { BUILTIN_CATEGORIES } from '../lib/categories';
import type { Db } from './types';

export const DATABASE_NAME = 'spendingboard.db';
const SCHEMA_VERSION = 1;

const SCHEMA = `
CREATE TABLE categories (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,
  type     TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  is_fixed INTEGER NOT NULL DEFAULT 0,
  UNIQUE (name, type)
);

CREATE TABLE transactions (
  id          INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  amount      INTEGER NOT NULL CHECK (amount > 0),
  note        TEXT CHECK (length(note) <= 100),
  date        TEXT NOT NULL, -- 'YYYY-MM-DD', tanggal lokal
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_transactions_date ON transactions (date);

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export async function migrate(db: Db): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) >= SCHEMA_VERSION) return;

  await db.withTransactionAsync(async () => {
    await db.execAsync(SCHEMA);
    for (const category of BUILTIN_CATEGORIES) {
      await db.runAsync(
        'INSERT INTO categories (id, name, type, is_fixed) VALUES (?, ?, ?, ?)',
        category.id,
        category.name,
        category.type,
        category.isFixed ? 1 : 0,
      );
    }
    await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  });
}
