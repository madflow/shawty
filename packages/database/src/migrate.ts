import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

async function apply() {
  const value = process.env.DATABASE_URL;
  const url = value && URL.parse(value);
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol))
    throw new Error("Missing migration target");
  const client = new pg.Client({
    connectionString: value,
    connectionTimeoutMillis: 5000,
    statement_timeout: 60_000,
  });
  try {
    await client.connect();
    await client.query("select pg_advisory_lock(830968477)");
    await migrate(drizzle(client), {
      migrationsFolder: fileURLToPath(new URL("../drizzle/", import.meta.url)),
    });
    console.log("Migrations are up to date.");
  } finally {
    await client.end();
  }
}

try {
  await apply();
} catch {
  console.error(
    "Migration failed. Check the target configuration, connectivity and migration history.",
  );
  process.exitCode = 1;
}
