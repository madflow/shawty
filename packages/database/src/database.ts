import { and, asc, eq, gt, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { readDatabaseSchema } from "./database-schema.js";
import { links as defaultLinks, linksInSchema } from "./schema.js";

export function openDatabase(connectionString: string, databaseSchema?: string) {
  const schema = readDatabaseSchema(databaseSchema);
  const links = schema ? linksInSchema(schema) : defaultLinks;
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
  });
  pool.on("error", () => console.error("An idle PostgreSQL connection failed."));
  const db = drizzle(pool);

  return {
    close: () => pool.end(),
    async ready() {
      await db
        .select({ ok: sql`1` })
        .from(links)
        .limit(1);
    },
    links: {
      async insert(input: Pick<typeof links.$inferInsert, "slug" | "destination" | "expiresAt">) {
        const [row] = await db
          .insert(links)
          .values(input)
          .onConflictDoNothing({ target: links.slug })
          .returning();
        return row;
      },
      async get(slug: string) {
        const [row] = await db.select().from(links).where(eq(links.slug, slug)).limit(1);
        return row;
      },
      async list(options: { after?: string; enabled?: boolean; limit: number }) {
        return db
          .select()
          .from(links)
          .where(
            and(
              options.after === undefined ? undefined : gt(links.slug, options.after),
              options.enabled === undefined ? undefined : eq(links.enabled, options.enabled),
            ),
          )
          .orderBy(asc(links.slug))
          .limit(options.limit);
      },
      async update(
        slug: string,
        patch: Partial<Pick<typeof links.$inferInsert, "destination" | "enabled" | "expiresAt">>,
      ) {
        const [row] = await db
          .update(links)
          .set({ ...patch, updatedAt: sql`now()` })
          .where(eq(links.slug, slug))
          .returning();
        return row;
      },
      async delete(slug: string) {
        const rows = await db.delete(links).where(eq(links.slug, slug)).returning({ id: links.id });
        return rows.length !== 0;
      },
    },
  };
}
