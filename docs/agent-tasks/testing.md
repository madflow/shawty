# Change a redirect or test it

1. Keep public routing in `apps/web/src/http.ts`. Do not add a page, a browser session, or redirects to non-HTTP(S) destinations.
2. Add a request-level test in `tests/http.test.ts`: use manual redirect mode, assert status and exact Location, and exercise a negative case. Tests use an ephemeral loopback port and an in-memory store.
3. If reverse proxy, database, or expiry changes, extend `scripts/release.sh` rehearsal. It uses its own Compose project and database volume with no production credentials.

Focused check: `pnpm exec vitest run tests/http.test.ts`; real-service gate: `make test-integration`.
