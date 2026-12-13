# Shawty

Shawty is a self-hosted, headless URL shortener with no accounts or admin UI.

- Generate a short link or choose a custom slug like `/guide`.
- Change the destination, set an expiry, or disable a link without changing its URL.
- Share public redirects and manage links with an API key over HTTP or through the CLI.

## Self-host with Docker Compose

On a Linux VPS, install Git, Docker Engine with Compose, Node.js **26.13.1**, pnpm **12.23.0**, Bash, curl, and OpenSSL. Run the commands from the root of a fresh Git checkout.

Point your domain at the VPS and open TCP ports **80** and **443**. Caddy handles HTTPS. Replace `s.example.com` below with your domain.

### 1. Build and test the images

```sh
pnpm release:build && pnpm release:rehearse
```

The rehearsal tests the images in an isolated Compose project. Continue only if it passes.

### 2. Configure the server

```sh
cp .env.production.example .env.production
chmod 600 .env.production
grep -E '^(WEB_IMAGE|MIGRATION_IMAGE)=' .artifacts/release.env
```

Edit `.env.production`:

- Set `CADDY_SITE=s.example.com` and `PUBLIC_ORIGIN=https://s.example.com`.
- Copy the two image lines printed above over the empty `WEB_IMAGE` and `MIGRATION_IMAGE` entries.
- Run `openssl rand -hex 32` separately for each of `POSTGRES_PASSWORD`, `DB_PASSWORD`, and `SHAWTY_API_KEYS`. Use a different value for each.

### 3. Start Shawty

Compose doesn't run migrations automatically. Start PostgreSQL, migrate, then start the rest only if both steps succeed:

```sh
dc() { docker compose --env-file .env.production -f compose.prod.yaml "$@"; }
dc up -d --wait db &&
  dc run --rm migrations &&
  dc up -d --wait
```

```sh
export SHAWTY_SERVER=https://s.example.com
curl -fsS -o /dev/null -w '%{http_code}\n' "$SHAWTY_SERVER/readyz"
```

Expect **200** from `/readyz`. The root `/` returns **404** because there's no landing page. See [Self-hosting](docs/self-hosting.md) for upgrades and backups.

## Create your first link

In the same Bash session, run `read -rsp 'API key: ' SHAWTY_API_KEY; echo` and paste one key from `SHAWTY_API_KEYS` at the hidden prompt.

```sh
export SHAWTY_API_KEY
curl -fsS "$SHAWTY_SERVER/api/rpc/links/create" \
  -H "Authorization: Bearer $SHAWTY_API_KEY" \
  -H 'Content-Type: application/json' \
  --data '{"json":{"slug":"guide","destination":"https://example.com/guide"}}'
```

The response contains `json.shortUrl`: `https://s.example.com/guide`. Check the public redirect without an API key:

```sh
curl -I "$SHAWTY_SERVER/guide"
# Expect 302 and Location: https://example.com/guide
```

## API at a glance

Public `GET` and `HEAD` requests to `/<slug>` return **302** for an active link or **404** if it's missing, disabled, or expired.

For admin requests, `POST` to `/api/rpc/links/{operation}` with `Authorization: Bearer <key>` and `Content-Type: application/json`. oRPC wraps inputs and successful results in a `json` field. The table shows what's **inside** that field.

| Operation | Example input                                 | Result                            |
| --------- | --------------------------------------------- | --------------------------------- |
| `create`  | `{"destination":"https://example.com/guide"}` | New link with a generated slug    |
| `list`    | `{"limit":10,"enabled":true}`                 | `links` and `nextCursor`          |
| `get`     | `{"slug":"guide"}`                            | Link details                      |
| `update`  | `{"slug":"guide","patch":{"enabled":false}}`  | Updated link                      |
| `delete`  | `{"slug":"guide"}`                            | `{"slug":"guide","deleted":true}` |

- **Create:** `slug` and `expiresAt` are optional. Use an ISO 8601 timestamp with a time zone for expiry.
- **List:** `limit`, `enabled`, and `after` are optional. Pass `nextCursor` as `after` until it's `null`.
- **Update:** include at least one of `destination`, `enabled`, or `expiresAt` in `patch`. Set `expiresAt` to `null` to remove expiry.

See the [API contract](packages/contracts/src/api.ts) for all fields and validation rules.

## CLI

With Make installed, run these from the checkout using the exported `SHAWTY_SERVER` and `SHAWTY_API_KEY` above:

```sh
pnpm install --frozen-lockfile
make cli-run ARGS='get guide'
make cli-run ARGS='--json list --limit 10'
make cli-run ARGS='update guide --url https://example.com/new'
```

For local development, the runner reads `.env.local` automatically. See [CLI usage and packaging](docs/cli.md) for more examples.

## Local development

Use Node.js **26.13.1**, pnpm **12.23.0**, Make, curl, and a running Docker daemon with Compose. Leave `DATABASE_URL` unset.

```sh
make init  # Once: install dependencies, create .env.local, start PostgreSQL, and migrate
make dev   # Daily: start the local server
```

In another terminal at the checkout root, check readiness and try the local CLI:

```sh
unset SHAWTY_SERVER SHAWTY_API_KEY
curl -fsS http://127.0.0.1:8787/readyz
make cli-run ARGS='list'
```

| Command                 | Purpose                                                                         |
| ----------------------- | ------------------------------------------------------------------------------- |
| `make down`             | Stop local PostgreSQL without deleting data (stop the server with Ctrl-C first) |
| `make db-migrate`       | Apply pending local migrations                                                  |
| `make check`            | Run static checks                                                               |
| `make test`             | Run unit and HTTP tests                                                         |
| `make build`            | Build the service, migrations, and CLI                                          |
| `make test-integration` | Build and test the images with Caddy and isolated PostgreSQL                    |
