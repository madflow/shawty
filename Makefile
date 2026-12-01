.DEFAULT_GOAL := help
.PHONY: help init dev down check format test test-integration build db-migrate cli-build cli-run cli-package cli-image

help:
	@printf '%s\n' 'init             Install pinned deps, start local PostgreSQL and migrate' \
	  'dev              Run the headless service in the foreground' \
	  'down             Stop local PostgreSQL, preserving data' \
	  'check            Run static checks' 'format           Rewrite formatting' \
	  'test             Run unit and HTTP tests' 'test-integration Run disposable Compose integration tests' \
	  'build            Build service, migration and CLI artifacts' 'db-migrate       Apply migrations to the local Compose database' \
	  'cli-build        Build the CLI' 'cli-run          Run CLI (ARGS defaults to --help)' \
	  'cli-package      Stage the portable CLI' 'cli-image        Build the CLI Docker image'

init:
	@command -v node >/dev/null || { echo 'Install the Node version in .node-version.' >&2; exit 1; }
	node scripts/local.mjs init
dev:
	@test -d node_modules && test -f .env.local || { echo 'Run make init first.' >&2; exit 1; }
	node scripts/local.mjs dev
down:
	node scripts/local.mjs down
db-migrate:
	node scripts/local.mjs migrate
check format test build:
	pnpm $@
test-integration:
	pnpm test:integration
cli-build cli-package cli-image:
	pnpm $(subst cli-,cli:,$@)
ARGS ?= --help
cli-run:
	pnpm cli:run $(ARGS)
