# Add a CLI command

1. Add a typed Commander command factory in `packages/cli/src/commands/` and register it in `src/program.ts`. Keep the entrypoint thin.
2. Use the typed admin client through `src/services/admin.ts`; never print credentials. Keep JSON machine-readable and send diagnostics to stderr. Do not add an extra admin transport.
3. Extend `tests/cli.test.ts` with parse, denial, and action tests using fresh programs.

Focused check: `pnpm exec vitest run tests/cli.test.ts`. Then run `make check`, `make cli-package`, and invoke `node .artifacts/cli/dist/cli.js --help` from outside the checkout using an absolute path.
