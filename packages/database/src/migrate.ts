import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { readDatabaseSchema } from "./database-schema.js";

async function apply() {
  const schema = readDatabaseSchema(process.env.DATABASE_SCHEMA);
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
    if (schema) {
      // Drizzle creates the schema for its journal before running unqualified migration SQL.
      await client.query(
        "select pg_catalog.set_config('search_path', pg_catalog.quote_ident($1), false)",
        [schema],
      );
    }
    await migrate(drizzle(client), {
      migrationsSchema: schema,
      migrationsFolder: fileURLToPath(new URL("../drizzle/", import.meta.url)),
    });
    console.log("Migrations are up to date.");
  } finally {
    await client.end();
  }
}

try {
  await apply();
} catch (error) {
  console.error(
    error instanceof Error && error.message.startsWith("Invalid configuration:")
      ? error.message
      : "Migration failed. Check the target configuration, connectivity and migration history.",
  );
  process.exitCode = 1;
}
