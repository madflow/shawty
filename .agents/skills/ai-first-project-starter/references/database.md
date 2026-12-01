# Persistence and migrations

**Use:** The product needs durable application data. **Boundary:** `@repo/database` owns connections, schema, parameterized server-side queries, migration generation and the one reviewed, committed Drizzle migration history (including auth schema). No generic repository layer or app-start migrations.

## Procedure

1. Default to pinned stable PostgreSQL 18+ with native `uuidv7()`, Drizzle, and a reusable `node-postgres` pool constructed per long-lived process from validated injected config. Close it on shutdown. Use plural snake_case tables, database-generated UUIDv7 primary keys, matching UUID foreign keys and enforce v7 for explicit IDs (also reject malformed IDs). Handlers coordinate through injected dependencies, not direct app queries.
2. Use Compose for local PostgreSQL and a separate disposable test DB. External URLs are for explicitly configured targets, never for default init or local migration commands. Generate and review SQL migrations; no schema pushes. Put apply in the package, delegate from root and release tooling. Follow [deployment](deployment.md) for a one-shot image and `tools`-profile service when Docker applies migrations.
3. For explicitly Cloudflare-hosted data instead use [D1](cloudflare.md) with one SQLite history and a tested ID/constraint strategy. Local D1 always migrates via the package's local Wrangler apply wrapping the shared state path, never via Docker even with an unrelated OCI service.
4. Document schema ownership, local apply safety, review/test commands and release delegation in the migration card.

**Failure and verification:** Check schema apply from scratch, rerun with nothing pending, DB defaults and rejection of wrong explicit IDs, real FKs and auth writes if enabled. Verify ordinary startup never migrates and an external target sentinel fails before execution without leaking values. A failed release migration must block the new revision. For Docker verify the same migration artifact runs without a source mount.

**Official sources:** [PostgreSQL UUID functions](https://www.postgresql.org/docs/18/functions-uuid.html), [Drizzle migrations](https://orm.drizzle.team/docs/migrations), [node-postgres pooling](https://node-postgres.com/features/pooling), [D1](https://developers.cloudflare.com/d1/).
