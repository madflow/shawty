# Shawty repository guide

Shawty is a headless redirect service. Keep the root unrendered and administrative operations off anonymous access. No user or session subsystem.

- `apps/web`: Node HTTP, public redirects, bearer verification and runtime configuration.
- `packages/contracts`: wire contract. `packages/api`: authorization policy, handlers and typed clients.
- `packages/database`: Drizzle schema, migrations, queries and connection lifecycle.
- `packages/cli`: Commander program and API-backed operations.

Run `make init`, `make dev`, `make check`, `make test` and `make build`. Use `make test-integration` for the real Docker/DB path. Do not deploy, migrate a remote target, or commit credentials without explicit authorization.

Task cards: [API](docs/agent-tasks/api.md) · [HTTP and tests](docs/agent-tasks/testing.md) · [Migrations](docs/agent-tasks/database.md) · [CLI](docs/agent-tasks/cli.md) · [Release](docs/agent-tasks/release.md).
