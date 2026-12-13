# Shawty CLI

The CLI manages links through the [admin API](../README.md#api-at-a-glance). It doesn't connect to PostgreSQL.

## Choose a server

- **Local:** after `make init` and `make dev`, run `make cli-run` in a second terminal. The checkout runner reads the port and key from `.env.local` when no server is selected. Unset `SHAWTY_SERVER` and `SHAWTY_API_KEY` to avoid remote overrides.
- **Remote:** export `SHAWTY_SERVER` and `SHAWTY_API_KEY` as in [Create your first link](../README.md#create-your-first-link), or supply them through a secret manager. `--server` overrides `SHAWTY_SERVER`. Never pass a key as a command argument.

The CLI sends keys only to HTTPS origins or loopback HTTP and doesn't follow admin API redirects.

## Manage links

From the checkout root with dependencies installed, use `make cli-run` for help or pass a command in `ARGS`:

```sh
make cli-run ARGS='create https://example.com/guide --slug guide'
make cli-run ARGS='get guide'
make cli-run ARGS='--json list --state enabled --limit 10 --all'
make cli-run ARGS='update guide --url https://example.com/new --expires-at 2035-01-01T00:00:00Z'
make cli-run ARGS='update guide --clear-expiry'
make cli-run ARGS='disable guide'
make cli-run ARGS='enable guide'
```

- Omit `--slug` to generate a slug. Slugs are case-sensitive and cannot be renamed. For a leading hyphen, use `--slug=-promo` on creation and `get -- -promo` for lookup.
- `list --all` fetches every page. `--state enabled` or `--state disabled` filters by the enabled flag, not expiry.
- `--expires-at` accepts an ISO 8601 timestamp with a time zone on create or update.
- Use `--json` for scripts. Diagnostics go to stderr and failures return a nonzero exit code.
- `make cli-run ARGS='delete guide --yes'` permanently deletes the link and frees the slug.

## Run outside the checkout

Build from the checkout root. The packaged CLI needs explicit server and key settings, not `.env.local`.

### Portable folder

```sh
make cli-package
node .artifacts/cli/dist/cli.js --help
```

Copy the entire `.artifacts/cli` folder, including `node_modules`. Run `node dist/cli.js` inside the copy with Node.js **26.13.1**. No pnpm or repository checkout is needed on the destination machine.

### Docker

```sh
make cli-image
docker run --rm shawty-cli:local --help
docker run --rm -e SHAWTY_SERVER -e SHAWTY_API_KEY shawty-cli:local list
```

Use a server reachable from the container. Its loopback address points to the container itself, not the host.
