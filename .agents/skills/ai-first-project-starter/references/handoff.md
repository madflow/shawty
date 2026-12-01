# Hand off a self-sufficient checkout

**Use:** After scaffolding and during acceptance. **Boundary:** Generated repo instructions are for day-to-day work; never copy this reference library or require the starter repo/global skills after handoff.

## Write the local handbook

1. Keep generated `AGENTS.md` short: ownership/boundaries, common commands, and links to one-screen cards under `docs/agent-tasks/`. Each card gives actual paths, a real example if available, short ordered instructions, a focused **runnable** check and relevant root gate. Do not leave placeholder links, scripts, or examples. Update affected cards in the same change as paths, scripts, fixtures or capabilities.
2. Lead the generated README with supported host prerequisites, `make init && make dev`, daily `make dev`, the local URL and Ctrl-C then `make down`. Include human setup, capability/service requirements, sandbox permissions versus local paths, exact pinned browser skill install/invocation, environment boundaries, release prerequisites, deviations and unrun checks. Include CLI invocation in all three modes only if enabled.
3. Index the baseline cards:

   | Card | Procedure to describe |
   | --- | --- |
   | Add a page route | Actual file-route and feature paths, Zod search validation, SSR loader rules, focused route/browser test. Not an oRPC procedure or private analysis schema change. |
   | Add a component | Feature path vs shared `@repo/ui` export, CSS and accessible states, focused component test. |
   | Add a unit/component test | Actual Vitest/Testing Library paths, fixtures and focused invocation. |
   | Add an E2E test | Actual Playwright spec path, production server and fixtures, semantic locators and focused spec run. |
   | Add an API procedure | First define the contract in `@repo/contracts/api`, then implement in `@repo/api`, choose the browser or worker surface, construct caller context, then run focused tests and root gates. Link actual contract, handler/router/client and context paths, distinguish page routes and private FastAPI changes, and cover policy and transport tests. |
   | Debug in a browser | Link the reviewed Playwright CLI skill, ignored paths and interactive commands; point to Playwright Test for regression and `make test-e2e`. |
   | Release and rollback | Actual build/rehearse/verify and conditional migrate commands, approval/target/secrets/backups, compatible rollout, API/job overlap, rollback decision and relevant gates from [deployment](deployment.md). |

4. Add cards only for enabled capabilities: migrations (database apply/generation and safety), auth changes (handler/context/cookies and denial tests), jobs (`@repo/contracts/jobs` payloads, `@repo/jobs` producers, actual worker paths), analysis API changes (private adapter and generated types in `@repo/api`, regenerate and offline drift commands), charts (primitive, feature and accessibility checks), and **Add a CLI command** (actual command/service paths, focused tests and root gates).

## Verify from a clean checkout

- Give a fresh agent only the project. Have it find browser debugging, add a shared component/E2E test, and extend a real feature by following the API card. Use a disposable fixture for missing product work; do not ship validation artifacts or demo endpoints. Check localized user copy vs English diagnostics and contract/implementation ownership.
- Check no global skills or home writes are required. Verify pre-install reviewed skill discovery, default help/pre-init refusal, frozen init/development, local URL and backing services, idempotent config and state-preserving shutdown. Exercise missing prerequisites, invalid config, readiness timeout and external target rejection.
- Run static gates with services stopped, then test, build, Chromium, enabled integration and release checks separately. Validate recipe-specific failure cases and selected capability behavior, not just command existence. Check release compatibility and cleanup. For starter acceptance, use separate new-repo fixtures for baseline, service-enabled, product CLI and opt-in Workers/D1, and other capability combinations required to exercise the recipes. Remove fixtures.
- Report what ran and passed, failed or was blocked, with exact commands and conditions. Name all unverified target checks; do not turn unavailable sandbox or deployment prerequisites into success. After handoff use the generated handbook, not a bootstrap rerun.

**Official sources:** [AGENTS.md](https://agents.md/), [Agent Skills specification](https://agentskills.io/specification), [Playwright Test](https://playwright.dev/docs/intro).
