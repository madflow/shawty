# Change the database schema

1. Edit `packages/database/src/schema.ts`; keep UUIDv7 defaults and update the parameterized queries in `src/database.ts` in that package.
2. Run `pnpm --filter @repo/database generate`. Review the SQL and commit it with the Drizzle metadata under `packages/database/drizzle/`. Keep Shawty table references unqualified so migrations follow `DATABASE_SCHEMA` when configured. Never use schema push against a deployed database.
3. Run `make db-migrate` on the Compose-managed local DB. Re-run to check idempotence; use `make test-integration` to apply from scratch on disposable state.
4. Production apply is a separate approved job using the migration image, with a verified target and backup. See [Release](release.md).
