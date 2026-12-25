import "server-only";
import path from "node:path";
import fs from "node:fs";
import type { PgDatabase } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import { seedRecipes } from "./seed";

/**
 * One data layer, two drivers.
 * - DATABASE_URL set: any Postgres (Neon on Vercel today, Supabase later). Same schema, same queries.
 * - No DATABASE_URL: PGlite, an embedded Postgres stored in .data/pglite on your machine.
 *   On Vercel without DATABASE_URL it falls back to /tmp, which is wiped between cold starts (demo only).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DB = PgDatabase<any, typeof schema>;

type Holder = { db?: Promise<DB> };
const g = globalThis as unknown as { __cq?: Holder };
const holder: Holder = (g.__cq ??= {});

const migrationsFolder = path.join(process.cwd(), "drizzle");

async function createDb(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    // prepare: false because Supabase's transaction pooler does not keep prepared statements.
    const client = postgres(url, { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 15 });
    return drizzle(client, { schema }) as unknown as DB;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = process.env.PGLITE_DIR
    ?? (process.env.VERCEL ? "/tmp/chefquest-pglite" : path.join(process.cwd(), ".data", "pglite"));
  fs.mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  await seedRecipes(db as unknown as DB);
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  holder.db ??= createDb().catch((e) => {
    holder.db = undefined;
    throw e;
  });
  return holder.db;
}

export { schema };

/**
 * True on Vercel without DATABASE_URL: each page runs on its own server copy with its own
 * temporary database, so a dish made on one page can be missing on the next. The browser then
 * carries the dish across (see components/recipe-carrier.tsx). Never true with a real database.
 */
export const ephemeralDb = () => !process.env.DATABASE_URL && Boolean(process.env.VERCEL);
