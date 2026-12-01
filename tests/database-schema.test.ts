import { describe, expect, it } from "vitest";
import { readDatabaseSchema } from "../packages/database/src/database-schema.js";

describe("DATABASE_SCHEMA", () => {
  it.each([undefined, ""])("keeps legacy behavior for %j", (value) => {
    expect(readDatabaseSchema(value)).toBeUndefined();
  });

  it.each(["shawty", "_tenant2", "a".repeat(63)])("accepts %s", (value) => {
    expect(readDatabaseSchema(value)).toBe(value);
  });

  it.each([
    "public",
    "drizzle",
    "information_schema",
    "pg_catalog",
    "Shawty",
    "1tenant",
    "shawty,public",
    "shawty\n",
    "a".repeat(64),
  ])("rejects %j", (value) => {
    expect(() => readDatabaseSchema(value)).toThrow("Invalid configuration: DATABASE_SCHEMA");
  });
});
