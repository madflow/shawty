# Static quality gates

**Use:** Every project, with enabled capability checks included. **Boundary:** Static gates do not start services or run test suites/builds. Format writes are explicit.

## Procedure

1. Pin Oxfmt and Oxlint; enable correctness and compatible React Hooks rules. Add stable `eslint-plugin-playwright` recommended rules scoped to Playwright specs via supported stable Oxlint JS plugin support, or a narrow ESLint flat config invoked by root lint. Do not apply those rules to Vitest.
2. Use strict TypeScript and separate `tsc --noEmit` tasks. Run whole-workspace Knip; declare legitimate entries such as router/protocol entries, generated wiring and CLI entry when applicable. Use narrow documented exceptions only. Include contracts and API in lint, type, dependency and build gates; source-first packages need no emit.
3. Expose `format:check`, `format` (write), `lint`, `typecheck`, `knip`, `build`; aggregate the non-writing checks in root `check` / `make check`. Add fast static capability checks (e.g. Ruff and offline generated type drift). Keep ignores explicit for runtime caches, emitted outputs and disposable files.

**Failure and verification:** Run with services stopped. Prove nonzero exits with disposable formatting, lint, type and unused-code failures; a Playwright rule violation must fail lint and not flag equivalent Vitest code. Restore fixtures, verify pinned frozen installs/cache invalidation, and run tests/build/release separately. If plugin support is unstable, use the scoped ESLint fallback, not a skipped gate.

**Official sources:** [Oxlint](https://oxc.rs/docs/guide/usage/linter.html), [Oxfmt](https://oxc.rs/docs/guide/usage/formatter.html), [Playwright ESLint plugin](https://github.com/playwright-community/eslint-plugin-playwright), [TypeScript](https://www.typescriptlang.org/tsconfig/#noEmit), [Knip](https://knip.dev/).
