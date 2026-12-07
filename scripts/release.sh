#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
record=.artifacts/release.env

build() {
  local revision tag web migration cli
  revision=$(git rev-parse --short HEAD)
  tag="$revision-$(date -u +%Y%m%d%H%M%S)-$$"
  web="shawty-web:$tag"
  migration="shawty-migrations:$tag"
  cli="shawty-cli:$tag"
  docker build -f apps/web/Dockerfile -t "$web" .
  docker build -f packages/database/Dockerfile -t "$migration" .
  docker build -f packages/cli/Dockerfile -t "$cli" .
  mkdir -p .artifacts
  local tmp
  tmp=$(mktemp .artifacts/release-XXXXXX)
  {
    printf 'WEB_IMAGE=%s\nMIGRATION_IMAGE=%s\nCLI_IMAGE=%s\n' "$web" "$migration" "$cli"
    printf 'WEB_ID=%s\n' "$(docker image inspect -f '{{.Id}}' "$web")"
    printf 'MIGRATION_ID=%s\n' "$(docker image inspect -f '{{.Id}}' "$migration")"
    printf 'CLI_ID=%s\n' "$(docker image inspect -f '{{.Id}}' "$cli")"
  } > "$tmp"
  mv "$tmp" "$record"
  printf 'Recorded local image tags and IDs in %s\n' "$record"
}

rehearse() (
  [[ -f "$record" ]] || { echo 'Run pnpm release:build first.' >&2; exit 1; }
  # shellcheck disable=SC1090
  source "$record"
  [[ "$(docker image inspect -f '{{.Id}}' "$WEB_IMAGE")" == "$WEB_ID" ]]
  [[ "$(docker image inspect -f '{{.Id}}' "$MIGRATION_IMAGE")" == "$MIGRATION_ID" ]]
  [[ "$(docker image inspect -f '{{.Id}}' "$CLI_IMAGE")" == "$CLI_ID" ]]
  local project="shawty-test-$(date +%s)-$$"
  local key
  key=$(openssl rand -hex 32)
  export WEB_IMAGE MIGRATION_IMAGE
  export POSTGRES_PASSWORD="$(openssl rand -hex 32)"
  export DB_PASSWORD="$(openssl rand -hex 32)"
  export SHAWTY_API_KEYS="$key" SHAWTY_API_KEY="$key"
  export PUBLIC_ORIGIN=http://127.0.0.1 CADDY_SITE=http://:80 INGRESS_IP=127.0.0.1 HTTP_PORT=0 HTTPS_PORT=0
  export DATABASE_SCHEMA=shawty_test
  unset COMPOSE_PROFILES
  compose() { docker compose --env-file "$record" -p "$project" -f compose.prod.yaml "$@"; }
  trap 'compose down -v --remove-orphans' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  compose up -d --wait --wait-timeout 60 db

  # Verify that an unreachable migration target is nonzero and web was not started.
  if compose run --rm --no-deps -e DATABASE_URL=postgresql://unused@127.0.0.1:1/unused migrations; then
    echo 'Expected migration failure.' >&2; exit 1
  fi
  [[ -z "$(compose ps -q web)" ]]
  # Apply the legacy migration first to ensure its journal cannot mask a new schema.
  compose run --rm --no-deps -e DATABASE_SCHEMA= migrations
  compose run --rm --no-deps migrations
  compose run --rm --no-deps migrations
  db_query() { compose exec -T db psql -v ON_ERROR_STOP=1 -U shawty -d shawty -Atc "$1"; }
  local migrations
  migrations=$(db_query 'select count(*) from drizzle.__drizzle_migrations')
  [[ "$migrations" -gt 0 ]]
  [[ "$(db_query 'select count(*) from shawty_test.__drizzle_migrations')" == "$migrations" ]]
  compose up -d --wait --wait-timeout 90 caddy
  local port caddy
  port=$(compose port caddy 80)
  caddy=$(compose ps -q caddy)
  node scripts/verify.mjs "http://$port"
  cli() { docker run --rm --network "container:$caddy" -e SHAWTY_API_KEY "$CLI_IMAGE" --server http://127.0.0.1 "$@"; }
  cli --help | grep -q 'Usage: shawty'
  cli --version | grep -E '^[0-9]+\.[0-9]+\.[0-9]+$'
  [[ "$(cli create 'https://example.com/a?b=1' --slug demo)" == 'http://127.0.0.1/demo' ]]
  local long_slug
  long_slug=$(node -p '"-A" + "0".repeat(253)')
  [[ "$(cli create https://example.com/upper --slug Demo)" == 'http://127.0.0.1/Demo' ]]
  [[ "$(cli create https://example.com/long --slug="$long_slug")" == "http://127.0.0.1/$long_slug" ]]
  cli get -- "$long_slug" >/dev/null
  [[ "$(curl -fsSI "http://$port/Demo" | tr -d '\r' | grep -i '^location:')" == 'Location: https://example.com/upper' ]]
  [[ "$(curl -fsSI "http://$port/$long_slug" | tr -d '\r' | grep -i '^location:')" == 'Location: https://example.com/long' ]]
  if db_query "insert into shawty_test.links(slug,destination) values ('${long_slug}0','https://example.com/')"; then
    echo 'Expected rejection of a 256-character slug.' >&2; exit 1
  fi
  cli create https://example.com/other --slug sample --expires-at 2000-01-01T00:00:00Z
  [[ "$(curl -fsSI "http://$port/demo" | tr -d '\r' | grep -i '^location:')" == 'Location: https://example.com/a?b=1' ]]
  [[ "$(curl -sS -o /dev/null -w '%{http_code}' "http://$port/sample")" == 404 ]]
  cli --json list --limit 1 --all | node -e 'const p=JSON.parse(require("node:fs").readFileSync(0)); if(p.links.length!==4)process.exit(1)'
  [[ "$(db_query 'select count(*) from public.links')" == 0 ]]
  [[ "$(db_query 'select min(uuid_extract_version(id)) from shawty_test.links')" == 7 ]]
  if db_query "insert into shawty_test.links(id,slug,destination) values ('550e8400-e29b-41d4-a716-446655440000','wrong-id','https://example.com/')"; then
    echo 'Expected explicit UUIDv4 rejection.' >&2; exit 1
  fi
  cli disable demo
  [[ "$(curl -sS -o /dev/null -w '%{http_code}' "http://$port/demo")" == 404 ]]
  cli update demo --url https://example.org/
  cli enable demo
  [[ "$(curl -sSI "http://$port/demo" | tr -d '\r' | grep -i '^location:')" == 'Location: https://example.org/' ]]
  cli update sample --clear-expiry
  [[ "$(curl -sS -o /dev/null -w '%{http_code}' "http://$port/sample")" == 302 ]]
  cli delete demo --yes
  if cli get demo; then echo 'Expected CLI lookup to fail after deletion.' >&2; exit 1; fi
  [[ "$(curl -sS -o /dev/null -w '%{http_code}' "http://$port/demo")" == 404 ]]
  echo 'Local Compose rehearsal passed.'
)

case "${1:-}" in
  build) build ;;
  rehearse) rehearse ;;
  integration) build; rehearse ;;
  *) echo 'Usage: release.sh build|rehearse|integration' >&2; exit 2 ;;
esac
