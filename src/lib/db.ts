import {
  getDatabase,
  MissingDatabaseConnectionError,
  type DatabaseConnection,
} from '@netlify/database';

/** Minimal query client contract shared across server (`pg`) and serverless (`neon`) pools. */
export interface DbQueryClient {
  query<R = Record<string, unknown>>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: R[]; rowCount: number | null }>;
}

/** Raised when a write/DB-only endpoint runs without `NETLIFY_DB_URL` configured. */
export class DatabaseUnavailableError extends Error {
  constructor() {
    super('Netlify Database ยังไม่ได้เชื่อมต่อใน environment นี้ (ไม่พบ NETLIFY_DB_URL)');
    this.name = 'DatabaseUnavailableError';
  }
}

let cachedDb: DatabaseConnection | null = null;

/**
 * Lazily creates and caches the module-scope `@netlify/database` client once per runtime instance.
 * Returns `null` when `NETLIFY_DB_URL` is absent (e.g. during build or plain `next dev`).
 */
export function tryGetDb(): DatabaseConnection | null {
  if (cachedDb) return cachedDb;
  try {
    cachedDb = getDatabase();
    return cachedDb;
  } catch (err) {
    if (err instanceof MissingDatabaseConnectionError) {
      return null;
    }
    throw err;
  }
}

/** Returns the shared `@netlify/database` client or throws `DatabaseUnavailableError`. */
export function requireDb(): DatabaseConnection {
  const db = tryGetDb();
  if (!db) {
    throw new DatabaseUnavailableError();
  }
  return db;
}

/** Runs `fn` inside a single SQL transaction (`BEGIN` / `COMMIT` / `ROLLBACK`). */
export async function withTransaction<T>(
  db: DatabaseConnection,
  fn: (client: DbQueryClient) => Promise<T>,
): Promise<T> {
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client as unknown as DbQueryClient);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
