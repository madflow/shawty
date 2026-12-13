# Self-hosting Shawty

For a fresh install, follow the [Docker Compose quickstart](../README.md#self-host-with-docker-compose). Keep `.env.production` private (mode `0600`) and out of version control. Only Caddy publishes ports. Keep DNS and the server clock correct for HTTPS certificate renewal.

## Build on a separate host

Build for the VPS architecture. Run `pnpm release:build` and `pnpm release:rehearse` on the build host. Transfer the tested images rather than rebuilding on the VPS.

```sh
# On the build host, from the checkout root
. .artifacts/release.env
docker image save -o .artifacts/shawty.tar "$WEB_IMAGE" "$MIGRATION_IMAGE"
```

Copy `shawty.tar`, `compose.prod.yaml`, and the matching `deploy/` directory to the VPS. Run `docker image load -i shawty.tar` there. Use the exact `WEB_IMAGE` and `MIGRATION_IMAGE` tags from the build host's `.artifacts/release.env` in `.env.production`. For a registry-based release, use approved image references pinned by digest instead.

## Upgrade and verify

1. Confirm the target and take a recoverable PostgreSQL backup or snapshot. Record the current image references and retain those images. Review the migrations for compatibility with the running version.
2. Test the new images and update only the image references in the existing `.env.production`. Don't overwrite the file with the example.
3. Run the [guarded startup commands](../README.md#3-start-shawty). If migration fails, stop and investigate before starting the new web image.
4. From the matching checkout, run `node scripts/verify.mjs https://s.example.com` with your hostname. Check an authenticated [CLI](cli.md) `list` and a known public redirect.

Rolling back the web image does not undo a migration. Check [release and rollback](agent-tasks/release.md) before reverting.

## Rotate API keys

All valid keys can manage all links. Generate a new key with `openssl rand -hex 32`. Append it to `SHAWTY_API_KEYS` in `.env.production`, separated by a comma with no spaces. Recreate the web service:

```sh
docker compose --env-file .env.production -f compose.prod.yaml up -d --wait --no-deps --force-recreate web
```

Switch clients to the new `SHAWTY_API_KEY` and verify access. Remove the old key from the server configuration and repeat the command.

## Persistent data

Compose stores PostgreSQL data in `pg-data` and Caddy state in `caddy-data` and `caddy-config`. Never run `down -v` on production: it deletes the volumes.

PostgreSQL creates the non-superuser `shawty` database owner on first initialization. Editing the environment file alone won't change a password in an existing database. Use hex passwords because Compose embeds `DB_PASSWORD` in the connection URL.

## Optional PostgreSQL schema

For a fresh install, set `DATABASE_SCHEMA=shawty` in `.env.production` before migrating. For local Compose, use `.env.local`. Outside Compose, give the migration job and web process the same setting.

The migration job creates the schema if needed and places `links` and `__drizzle_migrations` there. The migration role needs `CREATE` on the database and ownership of the schema. A separate web role needs `USAGE` on the schema and `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on `links`.

Use up to 63 lowercase ASCII letters, digits, or underscores, starting with a letter or underscore. `public`, `drizzle`, `information_schema`, and names starting with `pg_` are reserved.

**Changing the schema does not move existing links or migration history.** If the setting was previously unset, leave it unset or empty to keep the original table resolution (normally `public.links`) and the journal in `drizzle`.
