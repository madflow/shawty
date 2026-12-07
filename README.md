# Shawty

A headless URL shortener: public redirects, a private-by-key admin API, and a CLI. No accounts, sessions, signup, landing page, or admin UI.

## Local development

Install Node **26.13.1**, pnpm **12.23.0**, Make, and Docker with the Compose plugin and a running daemon. The first setup needs access to npm and the container registry. Release rehearsal also uses Bash, curl, and OpenSSL.

```sh
make init && make dev
```

The service listens at `http://127.0.0.1:8787`; `/readyz` checks the database, and `/` intentionally returns 404. Daily, run `make dev`. Use Ctrl-C to stop the server, then `make down` to stop PostgreSQL without deleting its volume.

`make init` generates a mode-0600 `.env.local` once, starts PostgreSQL on loopback port 55432, and runs an explicit migration job. Change the local ports in that file if needed. `make dev` doesn't install dependencies or migrate; use `make db-migrate` for pending local migrations. Local commands reject `DATABASE_URL` overrides. The pnpm store, release outputs, and local configuration are checkout-local and ignored. Dependency-provided skills (including tsdown's pending skill) are not required or approved.

## CLI

```sh
make cli-run ARGS='create https://example.com/guide --slug guide'
make cli-run ARGS='--json list --limit 10'
make cli-run ARGS='update guide --url https://example.com/new'
make cli-run ARGS='disable guide'
make cli-run ARGS='enable guide'
make cli-run ARGS='delete guide --yes'
```

The checkout runner uses local configuration unless you select a server explicitly. For remote use, provide `SHAWTY_SERVER` and `SHAWTY_API_KEY` through your environment or secret manager. `--server` overrides `SHAWTY_SERVER`. The CLI sends keys only to HTTPS origins or local loopback HTTP, and never follows admin API redirects.

| Mode            | Command                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------- |
| Checkout        | `pnpm run cli:run --help` or `make cli-build` then `node packages/cli/dist/cli.js --help` |
| Portable folder | `make cli-package` then `node .artifacts/cli/dist/cli.js --help`                          |
| Docker          | `make cli-image` then `docker run --rm shawty-cli:local --help`                           |

Copy the whole portable folder (including `node_modules`) to run it with pinned Node; no pnpm or checkout is needed. It has no native runtime dependencies. For Docker remote commands, pass `-e SHAWTY_SERVER -e SHAWTY_API_KEY` before the image name. Containers have their own loopback interface; it isn't the host's loopback.

Use `get` for one link and `list --all` for all pages. For a slug beginning with `-`, use `--slug=-promo` during creation and `get -- -promo` for lookup. `--state` filters by the enabled flag, not expiration. Set expiry with `--expires-at` (ISO timestamp with a timezone) or remove it with `update --clear-expiry`. Use `--json` for scripting; diagnostics go to stderr and failures exit nonzero.

## API and redirects

The web server uses Hono on Node.js. Admin operations are oRPC over HTTP POST at `/api/rpc/links/{create,list,get,update,delete}`. The [contract](packages/contracts/src/api.ts) defines request/response fields. Use `createAdminClient(origin, key)` from `@repo/api/client` in the workspace, or the oRPC JSON envelope directly:

```sh
curl -fsS "$SHAWTY_SERVER/api/rpc/links/list" \
  -H "Authorization: Bearer $SHAWTY_API_KEY" \
  -H 'Content-Type: application/json' --data '{"json":{"limit":5}}'
```

Use the returned `nextCursor` as `after`. All valid keys can administer all links. Public `GET` and `HEAD` to `/<slug>` return a non-cacheable **302** to the stored HTTP(S) URL. Incoming query params are not appended. Missing, disabled, and expired links return **404**. Custom slugs are 1–255 characters from `A–Z`, `a–z`, `0–9`, `-`, and `_`. They are case-sensitive (`Demo` and `demo` are distinct), unique, and immutable while a link exists. `api`, `healthz`, and `readyz` are reserved. A deleted slug can be used again.

## VPS deployment

1. Set up Docker Engine and Compose on a supported Linux server. Point the short-link hostname at the VPS, allow inbound TCP **80/443**, and keep the system clock in sync. Only Caddy publishes ports; it obtains and renews HTTPS certificates.
2. Build once with `pnpm release:build` and rehearse those images with `pnpm release:rehearse`. Load the same image artifacts for the VPS architecture or reference the approved registry images by digest. Do not rebuild after approval. Keep the matching Compose file and `deploy/` files with the release.
3. Copy `.env.production.example` to `.env.production`, set permissions to 0600, and fill every value. Set `CADDY_SITE` to the hostname and `PUBLIC_ORIGIN` to its HTTPS origin. Generate independent secrets using `openssl rand -hex 32`; use hex for database passwords because the connection URL is interpolated. Set `WEB_IMAGE` and `MIGRATION_IMAGE` to the approved references.

After confirming the target and taking a backup or recovery point for an existing database, run:

```sh
dc() { docker compose --env-file .env.production -f compose.prod.yaml "$@"; }
dc up -d --wait db &&
  dc run --rm migrations &&
  dc up -d --wait
```

Then run `node scripts/verify.mjs https://s.example.com` and an authenticated CLI `list`. If a migration fails, stop and investigate; do not start the new app. Compose startup does not apply migrations. The stock PostgreSQL image creates the non-superuser `shawty` database owner on first initialization. Editing the environment file does not reset a persisted database password.

To rotate an API key, add the new value to the comma-separated `SHAWTY_API_KEYS` (no spaces), recreate `web`, update clients, and then remove the old value and recreate `web` again. Never commit keys, and avoid passing them as CLI arguments. Caddy cert state and PostgreSQL data are stored on named volumes; don't use `down -v` on production.

See [release and rollback](docs/agent-tasks/release.md) for gates and rollback decisions.

## PostgreSQL schema

For a fresh install in a dedicated schema, set `DATABASE_SCHEMA=shawty` in `.env.production` (or `.env.local` for local Compose). Outside Compose, set it to the same value for both the migration job and the web process. The migration job creates the schema if needed and keeps both `links` and `__drizzle_migrations` there. Use a migration role with `CREATE` on the database and ownership of the schema. If web uses a separate role, grant it `USAGE` on the schema and `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on `links`.

Use an unquoted-style identifier of up to 63 characters: start with a lowercase ASCII letter or underscore, then use lowercase ASCII letters, digits, or underscores. `public`, `drizzle`, `information_schema`, and names starting with `pg_` are reserved.

Leave the setting unset or empty for existing installs that don't use it. That preserves the original table resolution (normally `public.links`) and Drizzle's journal in `drizzle`. Setting or changing the schema does **not** move existing links or migration history.

## Verification

Run `make check`, `make test`, and `make build` separately. `make test-integration` builds and exercises the images through Caddy and isolated PostgreSQL, then removes only the test project. The starter's rendering, UI package, browser tooling, and account recipes were intentionally omitted for this headless service. Local rehearsal uses HTTP on loopback; verify DNS, public HTTPS, and certificate renewal on the actual VPS.
