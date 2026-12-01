# Unit, integration and browser tests

**Use:** Every project; add isolated real-service tests when needed. **Boundary:** No production credentials, manual-browser substitutes or numeric coverage thresholds.

## Procedure

1. Configure pinned Vitest and Testing Library for logic/components, deterministic fixtures, semantic queries and assertions on observable behavior. Keep examples tied to real product paths.
2. For real-service contracts, provision isolated instances/state with readiness timeouts, test-only credentials and cleanup on failure. Assert the configuration is disposable before writing. Make `test:integration` conditional and fail explicitly if required prerequisites are unavailable; never silently skip requested coverage.
3. Run Chromium Playwright Test non-interactively against a **served production build**, not a dev server. Check meaningful initial SSR HTML, hydration, browser rendering and no uncaught errors; exercise critical journeys and real browser RPC where present. Use semantic locators, isolated fixtures, deterministic data, configured timeouts and observable waits. Use ignored local downloads and output dirs per [local skills](local-skills.md).
4. Expose root `test`, `test:e2e` and conditional `test:integration` with targeted commands in the cards and provisioning/cleanup in the README. Keep browser and real-service tests uncached. Cover [API](api.md) transports and selected capability failure cases separately from static checks.

**Failure and verification:** Missing browser, permission, daemon, or service must fail with an actionable diagnostic. Run tests, build, and the Chromium gate after frozen setup; inspect initial-HTML and network assertions, confirm failure propagation and cleanup. Interactive CLI debugging doesn't pass automated E2E.

**Official sources:** [Vitest](https://vitest.dev/guide/), [Testing Library](https://testing-library.com/docs/), [Playwright Test](https://playwright.dev/docs/intro), [Playwright web server](https://playwright.dev/docs/test-webserver).
