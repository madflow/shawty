# Workspace and developer commands

**Use:** Every project. **Boundary:** One deployable web app unless a real frontend-only or separate-backend requirement is documented. Optional packages must contain real work; no empty placeholders.

## Layout and task graph

- Create private pnpm workspace globs `apps/*` and `packages/*`; always include `apps/web`, `packages/ui`, `packages/contracts`, `packages/api`, named `@repo/*`. Declare internal dependencies explicitly with `workspace:*`. Keep a single pnpm lockfile and shared tooling configuration at the root. Resolve executables via pinned workspace tools and root scripts.
- Default to public source-first TypeScript exports; use named subpaths for contracts, compatible React peers and public CSS for UI. No deep sibling or package-to-app imports. Apps own runtime config validation and dependency construction, not library import side effects. Run dev apps on the host; Compose supplies backing services and, when needed, the explicit migration job. Workers-local bindings use their local runtime instead.
- When a package needs emitted public exports, use pinned stable tsdown in its `build`. Use explicit public entry points and emit JS and declarations into `dist/`; point exports at actual outputs without changing public subpath names. Include upstream builds in Turbo and declare `dist/**` as output. Do not convert otherwise source-first packages or add an export-build Make target. Keep non-emitting tsc typechecks, framework builds for apps, and NodeNext tsc emit for the CLI bin.
- Use local Turbo caching for deterministic checks/builds. Model dependency edges for transitive **source** as well as emitted builds (source-only packages need not emit); hash relevant root configs, lockfile, workspace metadata and build-time env, and declare actual build outputs. No remote cache by default. Never cache dev, writes, migrations, service tests, Playwright, CLI invocation/staging, or release orchestration. Exclude local runtime paths and `.artifacts/` from source checks, cache inputs, Git and Docker contexts.

## Root Makefile

Set the default goal to help. Support standard invocations with `.DEFAULT_GOAL := help` and `.PHONY` declarations for supported targets. Keep targets thin: delegate to root scripts or shared wrappers without copying configuration. Help works before dependencies are installed and lists only available commands. Use repo-relative paths; wrappers locate root and derive local cache paths at runtime.

| Target | Delegate/behavior |
| --- | --- |
| `help` | Print available commands, no setup needed. |
| `init` | Validate pins and host prerequisites. Frozen pnpm install and locked uv sync if enabled. Install pinned Chromium into ignored checkout-local storage. Provision missing ignored config from safe templates with usable local defaults or generated secrets; never overwrite existing files or values. Start and wait for backing services with a bounded timeout. If migrations are enabled, call `make db-migrate` for explicitly local state only. Leave services running without watchers. |
| `dev` | First run a dependency-free preflight; point uninitialized checkouts to `make init` **before** invoking pnpm, other package tools or services. Root `dev` validates effective config without printing values, starts services and waits with timeout, then runs long-lived dev apps in the foreground and prints the ready app URL. Ctrl-C stops foreground processes. No installs, config writes or migrations; existing aliases, if any, delegate to the same launcher. |
| `down` | Stop backing services, preserving volumes/Workers state; report if none. No migrations. |
| `check` | Non-writing format, lint (including Playwright lint), non-emitting types, Knip and enabled fast static checks (e.g. Ruff, offline analysis contract drift). Nonzero on failure. No installs, services, browser, test suites or builds. |
| `format`, `test`, `test-e2e`, `build` | Separate write formatter, unit/component test, production browser test, and build targets; delegate to corresponding root scripts. |
| `test-integration` | Only if the root script exists; isolate provisioning and cleanup. |
| `db-migrate` | Only if the root script exists. With Compose, validate the effective target is the Compose-managed dev DB **before** `docker compose run --rm migrations`; do not accept arbitrary external URLs or an override of the migration container target. For D1, delegate to the database package's explicitly local Wrangler apply command using the same local persistence path as dev. Release migration is separate. |

For a product CLI add only the targets in [CLI](cli.md). Do not add Make targets for contracts or API; include both in root gates. The README leads with host prerequisites and `make init && make dev`, daily `make dev`, the local URL and Ctrl-C then `make down`. No manual copies/exports or startup commands for default services.

**Failure and verification:** Clean-checkout help and pre-init refusal must run without installed tools. Exercise missing prerequisites, invalid config, readiness timeout, external migration sentinel, init twice with sentinel values, and dev side effects/shutdown with state preserved. On a disposable built-export fixture verify generated JS/declarations and a workspace consumer, and verify source-first exports without emit. Prove cache invalidation for transitive source/config/lock/build-env and report any blocked checks.

**Official sources:** [pnpm workspaces](https://pnpm.io/workspaces), [Turbo tasks](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks), [tsdown](https://tsdown.dev/), [GNU Make](https://www.gnu.org/software/make/manual/), [Docker Compose](https://docs.docker.com/compose/).
