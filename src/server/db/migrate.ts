/** Runs migrations and seed data against DATABASE_URL. Does nothing without it (PGlite migrates itself). */
import path from "node:path";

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
  const client = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await seedRecipes(db as any);
  await client.end();
  console.log("[db] Migrated and seeded.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
