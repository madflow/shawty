# Durable jobs

**Use:** Work must survive request/process lifetime. **Boundary:** No dummy jobs, browser queue polling, web imports of worker handlers, or best-effort substitute for required atomicity.

## Decide atomicity first

Ask if unclear whether the business write and enqueue must commit or roll back together. If yes, require Graphile Worker with the write and enqueue in the **same PostgreSQL transaction**; an unrelated queue DB does not qualify. If the affected data isn't already on PostgreSQL (including D1), ask for approval to use PostgreSQL. If declined, stop on the unmet requirement. For independent messages default to Graphile Worker on PostgreSQL or use [Cloudflare Queues](cloudflare.md) on explicit opt-in; no PostgreSQL or D1 required by Queues.

## Procedure

1. Define names and serialized Zod payloads in `@repo/contracts/jobs`. Keep payloads small and nonsecret. Implement server-only producer helpers in `@repo/jobs`; for coupled writes accept the actual transaction connection and enqueue on it.
2. In `apps/worker`, wire the selected runtime, validate incoming payloads against the same schema then call approved in-process operations from `@repo/api/server`. Inject worker identity and dependencies at the app; never trust payload identity or let it grant permissions. No dependence on web uptime.
3. Implement idempotency, bounded retries/concurrency, safe structured logs, failed-job inspection/replay and graceful shutdown. For Graphile Worker apply vendor migrations explicitly, with a history separate from app Drizzle migrations. Don't add Drizzle just for queues. For Queues configure acknowledgment/retry and a DLQ.
4. Jobs card points to actual contract, producer and handler paths, commands/tests for validation, rollout, and diagnosis. Version incompatible payloads and keep old handlers until queued work drains and the rollback window closes.

**Failure and verification:** Prove producer-to-consumer delivery, invalid-payload rejection, duplicate handling, retry/failure policy and replay. For coupled writes force rollback and assert neither write nor job survived. Stop web and prove the worker can still call approved operations and cannot call unapproved ones.

**Official sources:** [Graphile Worker](https://worker.graphile.org/docs), [Graphile SQL add_job](https://worker.graphile.org/docs/sql-add-job), [Cloudflare Queues](https://developers.cloudflare.com/queues/), [Zod](https://zod.dev/).
