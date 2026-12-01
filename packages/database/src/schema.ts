import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  pgSchema,
  pgTable,
  type PgTableFn,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

function defineLinks<TSchema extends string | undefined>(table: PgTableFn<TSchema>) {
  return table(
    "links",
    {
      id: uuid()
        .primaryKey()
        .default(sql`uuidv7()`),
      slug: text().notNull().unique(),
      destination: text().notNull(),
      enabled: boolean().notNull().default(true),
      expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
      createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
        .notNull()
        .defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
        .notNull()
        .defaultNow(),
    },
    (table) => [
      check("links_id_uuidv7", sql`uuid_extract_version(${table.id}) IS NOT DISTINCT FROM 7`),
      check(
        "links_slug_valid",
        sql`${table.slug} COLLATE "C" ~ '^[a-z0-9][a-z0-9_-]{0,62}$' AND ${table.slug} NOT IN ('api', 'healthz', 'readyz')`,
      ),
    ],
  );
}

export const links = defineLinks(pgTable);

export function linksInSchema(schema: string) {
  return defineLinks(pgSchema(schema).table);
}
