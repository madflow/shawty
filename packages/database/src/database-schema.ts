export function readDatabaseSchema(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (
    !/^[a-z_][a-z0-9_]{0,62}$/.test(value) ||
    value.startsWith("pg_") ||
    ["public", "drizzle", "information_schema"].includes(value)
  ) {
    throw new Error(
      "Invalid configuration: DATABASE_SCHEMA must be a non-reserved PostgreSQL schema name",
    );
  }
  return value;
}
