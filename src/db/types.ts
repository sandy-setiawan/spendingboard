/**
 * Bagian dari `SQLiteDatabase` milik expo-sqlite yang dipakai aplikasi.
 * Dipisah agar query bisa diuji di komputer memakai SQLite bawaan Node.
 */
export type SqlValue = string | number | null;

export interface Db {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, ...params: SqlValue[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getAllAsync<T>(source: string, ...params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(source: string, ...params: SqlValue[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
