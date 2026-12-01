import { Pool } from 'pg';
import type { QueryResult, QueryResultRow } from 'pg';

/**
 * PostgreSQL connection pool.
 *
 * Uses DATABASE_URL when set, otherwise a local dev database
 * (postgres://postgres:postgres@localhost:5432/ecommerce_store).
 * The pool is created lazily — importing this module never opens a
 * connection, so the server can start and the test suite can run
 * with no database present. Callers should treat a failed query as
 * "database unavailable" and fall back gracefully (see the route
 * handlers), rather than crashing the process.
 */

const DEFAULT_DATABASE_URL = 'postgres://postgres:postgres@localhost:5432/ecommerce_store';

export const databaseUrl = process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
export const isDatabaseUrlConfigured = Boolean(process.env.DATABASE_URL);

let pool: Pool | undefined;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: databaseUrl,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 2_000,
    });
    // A pool error on an idle client must not crash the process.
    pool.on('error', (err) => {
      console.warn('[db] idle client error:', (err as Error).message);
    });
  }
  return pool;
}

/** Close the pool (used by tests / graceful shutdown). */
export async function closePool(): Promise<void> {
  if (pool) {
    const p = pool;
    pool = undefined;
    await p.end();
  }
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params as never[]);
}

/** True when the database answers a trivial query. */
export async function checkDatabase(): Promise<boolean> {
  try {
    await query('SELECT 1');
    return true;
  } catch (err) {
    console.warn(
      '[db] database unavailable:',
      (err as Error).message,
      isDatabaseUrlConfigured
        ? '(DATABASE_URL is set)'
        : '(no DATABASE_URL — tried the local dev database)',
    );
    return false;
  }
}

/** Connection-level failures (refused, timeout, DNS) — as opposed to SQL errors. */
export function isConnectionError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return (
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === '57P01' || // admin_shutdown
    /timeout|connect/i.test((err as Error)?.message ?? '')
  );
}
