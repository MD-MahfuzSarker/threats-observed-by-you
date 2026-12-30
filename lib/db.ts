/**
 * One small interface over two databases:
 *  - Postgres (DATABASE_URL is set): used on Vercel
 *  - PGlite, a Postgres that runs inside Node: used on a developer's computer
 */
import { SCHEMA } from "./schema.ts";
import { seedIfEmpty } from "./seed.ts";

export interface Queryable {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Database extends Queryable {
  exec(sql: string): Promise<void>;
  tx<T>(work: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;
}

export async function openPostgres(connectionString: string): Promise<Database> {
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  // Without a listener, a dropped idle connection would crash the whole process.
  pool.on("error", (error) => console.error("Idle database connection failed:", error.message));
  return {
    query: async <T>(sql: string, params: unknown[] = []) => (await pool.query(sql, params)).rows as T[],
    exec: async (sql) => void (await pool.query(sql)),
    close: () => pool.end(),
    async tx(work) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await work({
          query: async <T>(sql: string, params: unknown[] = []) => (await client.query(sql, params)).rows as T[],
        });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

/** Without a folder, the data lives in memory only. The tests use that. */
export async function openPglite(folder?: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  const lite = await PGlite.create(folder);
  return {
    query: async <T>(sql: string, params: unknown[] = []) => (await lite.query<T>(sql, params)).rows,
    exec: async (sql) => void (await lite.exec(sql)),
    close: () => lite.close(),
    tx: <T>(work: (q: Queryable) => Promise<T>) =>
      lite.transaction((t) =>
        work({ query: async <R>(sql: string, params: unknown[] = []) => (await t.query<R>(sql, params)).rows }),
      ) as Promise<T>,
  };
}

/** Creates missing tables and adds the demo data to an empty database. Safe to run again. */
export async function prepare(db: Database): Promise<void> {
  await db.exec(SCHEMA);
  await seedIfEmpty(db);
}

async function open(): Promise<Database> {
  const url = databaseUrl();
  if (url) return openPostgres(url);
  if (process.env.VERCEL) {
    throw new Error("DATABASE_URL is missing. Connect a Postgres database in Vercel, then redeploy.");
  }
  const { mkdirSync } = await import("node:fs");
  mkdirSync(".data", { recursive: true });
  const db = await openPglite(".data/pglite");
  await prepare(db);
  return db;
}

// Kept on globalThis so that hot reloading does not open the database twice.
const store = globalThis as typeof globalThis & { toyDb?: Promise<Database> };

export function getDb(): Promise<Database> {
  store.toyDb ??= open().catch((error) => {
    store.toyDb = undefined;
    throw error;
  });
  return store.toyDb;
}
