# Add or modify an admin operation

1. Define inputs, outputs, and safe errors in `packages/contracts/src/api.ts`.
2. Implement it in `packages/api/src/server.ts`. Keep it behind the admin router middleware, use the injected store, and keep DB exceptions private. The typed HTTP caller is in `packages/api/src/client.ts`.
3. If persistence changes, update the store and add a real PostgreSQL integration assertion. The only HTTP admin mount and the request-scoped auth context are in `apps/web/src/http.ts`.
4. Exercise denied keys, invalid input, valid wire output and in-process policy in `tests/http.test.ts`.

Focused check: `pnpm exec vitest run tests/http.test.ts`; then `make check` and `make build`.
