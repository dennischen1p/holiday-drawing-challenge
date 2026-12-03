// Database access. Every query goes through query(), which:
//  - turns off Next.js caching (noStore + fetch cache "no-store"),
//  - creates the tables automatically the first time,
//  - accepts both result shapes the Neon driver can return.
import { neon } from "@neondatabase/serverless";
import { unstable_noStore as noStore } from "next/cache";

export type Row = Record<string, unknown>;

export class ConfigError extends Error {
  missing: string[];
  constructor(missing: string[]) {
    super(`Missing configuration: ${missing.join(", ")}`);
    this.name = "ConfigError";
    this.missing = missing;
  }
}

type NeonClient = ReturnType<typeof neon>;
let client: NeonClient | null = null;

function getClient(): NeonClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new ConfigError(["DATABASE_URL"]);
  if (!client) {
    client = neon(url, { fetchOptions: { cache: "no-store" } });
  }
  return client;
}

/** The Neon driver may return an array of rows or an object with a rows array. */
export function normalizeRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === "object") {
    const rows = (result as { rows?: unknown }).rows;
    if (Array.isArray(rows)) return rows as T[];
  }
  return [];
}

async function rawQuery<T>(text: string, params: unknown[] = []): Promise<T[]> {
  noStore();
  const sql = getClient();
  const result: unknown = await sql.query(text, params);
  return normalizeRows<T>(result);
}

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS submissions (
     id            SERIAL PRIMARY KEY,
     email         TEXT NOT NULL,
     name          TEXT NOT NULL,
     title         TEXT NOT NULL DEFAULT '',
     image_url     TEXT NOT NULL,
     blob_pathname TEXT NOT NULL,
     created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
     CONSTRAINT submissions_email_unique UNIQUE (email)
   )`,
  `CREATE TABLE IF NOT EXISTS game (
     id                   INTEGER PRIMARY KEY CHECK (id = 1),
     phase                TEXT NOT NULL DEFAULT 'submitting'
                            CHECK (phase IN ('submitting', 'voting', 'closed')),
     prompt               TEXT NOT NULL DEFAULT '',
     winner_submission_id INTEGER REFERENCES submissions(id) ON DELETE SET NULL,
     bonusly_sent         BOOLEAN NOT NULL DEFAULT FALSE,
     closed_at            TIMESTAMPTZ
   )`,
  `CREATE TABLE IF NOT EXISTS votes (
     voter_email   TEXT PRIMARY KEY,
     submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
     created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
  `CREATE INDEX IF NOT EXISTS votes_submission_id_idx ON votes (submission_id)`,
  `ALTER TABLE submissions ADD COLUMN IF NOT EXISTS image_access TEXT NOT NULL DEFAULT 'public'`,
  `CREATE TABLE IF NOT EXISTS players (
     email     TEXT PRIMARY KEY,
     name      TEXT NOT NULL,
     last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
   )`,
];

// Postgres errors that just mean "another request created it at the same moment".
const ALREADY_EXISTS_CODES = new Set(["42P07", "42710", "23505", "42701"]);

async function createSchema(): Promise<void> {
  for (const statement of SCHEMA_STATEMENTS) {
    try {
      await rawQuery(statement);
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      if (typeof code === "string" && ALREADY_EXISTS_CODES.has(code)) continue;
      throw err;
    }
  }
}

let schemaReady: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = createSchema().catch((err: unknown) => {
      schemaReady = null; // try again on the next request
      throw err;
    });
  }
  return schemaReady;
}

/** Run one SQL statement with $1, $2... parameters and get the rows back. */
export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  noStore();
  await ensureSchema();
  return rawQuery<T>(text, params);
}
