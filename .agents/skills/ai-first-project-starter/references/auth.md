# Accounts and sessions

**Use:** Real accounts are needed. **Boundary:** `@repo/auth` owns Better Auth configuration; database owns app migrations. Auth protocol and SDK remain separate from oRPC procedure authorization.

## Procedure

1. Pin compatible Better Auth and Drizzle adapter; use DB-backed sessions, plural model mappings and database UUIDv7 defaults on PostgreSQL. Verify the adapter can defer ID generation and preserve references on real writes. For D1 verify the selected strategy explicitly rather than assuming PostgreSQL behavior. Commit schema changes through `@repo/database`.
2. Construct and inject auth dependencies on the server. Mount the Better Auth handler in web and derive the current session on the server when building oRPC context. Enforce each procedure's own access and resource ownership. Document cookie flags, origin policy and trusted origins by environment.
3. Default to email/password with verification and reset. Use Mailpit locally and an isolated test sink; require approved transport before production signup. Don't log secrets/tokens. Add roles/organizations only for real requirements. Index an auth task card with handler, server config, migration and focused denial tests.

**Failure and verification:** Test real sign-up/session writes, defaults/FKs, verification/reset in the test sink, unauthenticated and cross-owner denial, and invalid origins. Report stable adapter incompatibility rather than bypassing ID/constraint checks. Don't enable public signup with missing transport.

**Official sources:** [Better Auth Drizzle adapter](https://www.better-auth.com/docs/adapters/drizzle), [email/password](https://www.better-auth.com/docs/authentication/email-password), [Better Auth security](https://www.better-auth.com/docs/reference/security), [Mailpit](https://mailpit.axllent.org/).
