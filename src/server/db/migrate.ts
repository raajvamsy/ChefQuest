/**
 * Runs migrations and seed data against DATABASE_URL during `npm run build`. Does nothing without it
 * (local PGlite migrates itself on first request).
 *
 * Supabase's transaction pooler (port 6543) can hand each statement to a different connection, so a
 * lock taken there would not hold. Migrations therefore use the session pooler on the same host
 * (port 5432), or DATABASE_MIGRATION_URL when set, and take an advisory lock so two builds running
 * at the same time never migrate at once. The connection string is never printed.
 */
import path from "node:path";

const LOCK_ID = 727274; // any fixed number, shared by every ChefQuest build

function migrationUrl(url: string) {
  if (process.env.DATABASE_MIGRATION_URL) return process.env.DATABASE_MIGRATION_URL;
  try {
    const u = new URL(url);
    if (u.hostname.endsWith("pooler.supabase.com") && u.port === "6543") { u.port = "5432"; return u.toString(); }
  } catch {}
  return url;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log("[db] No DATABASE_URL, skipping (local PGlite migrates on first request).");
    return;
  }
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const schema = await import("./schema");
  const { seedRecipes } = await import("./seed");
  const client = postgres(migrationUrl(url), { prepare: false, max: 1, connect_timeout: 15, onnotice: () => {} });
  try {
    await client`select pg_advisory_lock(${LOCK_ID})`;
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await seedRecipes(db as any);
    console.log("[db] Migrated and seeded.");
  } finally {
    await client`select pg_advisory_unlock(${LOCK_ID})`.catch(() => {});
    await client.end();
  }
}

main().catch((e) => {
  // Print the reason only, never the connection string.
  console.error("[db] Migration failed:", e instanceof Error ? e.message.replace(/postgres(ql)?:\/\/\S+/g, "<database url>") : "unknown error");
  process.exit(1);
});
