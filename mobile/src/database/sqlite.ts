import * as SQLite from 'expo-sqlite';

export interface DbRunResult {
  lastInsertRowId: number;
  changes: number;
}

export interface DbAdapter {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: unknown[]): Promise<DbRunResult>;
  getAllAsync<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  getFirstAsync<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  withTransactionAsync(fn: () => Promise<void>): Promise<void>;
}

const SCHEMA_SQL = `
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    client_id TEXT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    is_investment INTEGER NOT NULL DEFAULT 0,
    opening_balance_paise INTEGER NOT NULL DEFAULT 0,
    current_balance_paise INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'INR',
    description TEXT DEFAULT '',
    icon TEXT DEFAULT 'landmark',
    color TEXT DEFAULT '#059669',
    is_archived INTEGER NOT NULL DEFAULT 0,
    sync_version INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_accounts_user ON accounts(user_id);

  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    client_id TEXT,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'expense',
    icon TEXT DEFAULT 'tag',
    color TEXT DEFAULT '#059669',
    subcategories_json TEXT NOT NULL DEFAULT '[]',
    is_default INTEGER NOT NULL DEFAULT 0,
    is_archived INTEGER NOT NULL DEFAULT 0,
    sync_version INTEGER NOT NULL DEFAULT 1
  );
  CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    amount_paise INTEGER NOT NULL,
    account_id TEXT NOT NULL,
    account_name TEXT DEFAULT '',
    account_color TEXT DEFAULT '#059669',
    destination_account_id TEXT,
    destination_account_name TEXT DEFAULT '',
    category_id TEXT,
    category_name TEXT DEFAULT '',
    subcategory TEXT DEFAULT '',
    payment_method TEXT NOT NULL DEFAULT 'upi',
    date TEXT NOT NULL,
    description TEXT DEFAULT '',
    merchant TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    is_recurring INTEGER NOT NULL DEFAULT 0,
    recurring_json TEXT,
    client_id TEXT,
    idempotency_key TEXT,
    sync_version INTEGER NOT NULL DEFAULT 1,
    is_deleted INTEGER NOT NULL DEFAULT 0,
    pending_sync INTEGER NOT NULL DEFAULT 0,
    created_at TEXT,
    updated_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, date DESC);

  CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    month TEXT NOT NULL,
    data_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS sync_queue (
    queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    client_id TEXT NOT NULL,
    idempotency_key TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    base_version INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    retry_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_queue_user ON sync_queue(user_id, queue_id);

  CREATE TABLE IF NOT EXISTS sync_meta (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
`;

let dbPromise: Promise<DbAdapter> | null = null;
let overrideAdapter: DbAdapter | null = null;

export function setSqliteAdapterForTests(adapter: DbAdapter | null) {
  overrideAdapter = adapter;
  dbPromise = null;
}

export async function getDatabase(): Promise<DbAdapter> {
  if (overrideAdapter) return overrideAdapter;
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('spendwise.db');
      await db.execAsync(SCHEMA_SQL);
      const adapter: DbAdapter = {
        execAsync: (sql) => db.execAsync(sql),
        runAsync: (sql, params = []) => db.runAsync(sql, params as SQLite.SQLiteBindParams),
        getAllAsync: <T,>(sql: string, params = []) =>
          db.getAllAsync<T>(sql, params as SQLite.SQLiteBindParams),
        getFirstAsync: <T,>(sql: string, params = []) =>
          db.getFirstAsync<T>(sql, params as SQLite.SQLiteBindParams),
        withTransactionAsync: (fn) => db.withTransactionAsync(fn),
      };
      return adapter;
    })();
  }
  return dbPromise;
}

export { SCHEMA_SQL };
