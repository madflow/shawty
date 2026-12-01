# Add a product CLI

**Use:** Explicitly selected during bootstrap for a real project task. **Boundary:** Not the Playwright CLI. No watcher, port, Compose service, native binary or npm publication.

## Package and program

1. Create private `packages/cli` (`@repo/cli`) with the agreed executable name or `project-cli`. Pin stable compatible `@commander-js/extra-typings` on pinned Node LTS; check its documented Commander dependency relationship and add no direct `commander` dep unless required. Import both `Command` and `Option` from the wrapper.
2. Use strict TypeScript with `"type": "module"`, NodeNext and `.js` relative specifiers. Use tsc to emit `src/` into `dist/`; separate `tsc --noEmit` for types. Map the executable in manifest `bin` to `dist/cli.js`; preserve `#!/usr/bin/env node` on the first line of `src/cli.ts` and emitted entry. The entry point obtains version from the package manifest relative to its own location, never cwd.
3. Export `createProgram()` from `src/program.ts`; each call builds a fresh root with name/version, `.showHelpAfterError()`, `.showSuggestionAfterError()` and `.addCommand()` for each factory. Keep `src/cli.ts` thin: await `program.parseAsync(process.argv)`; on unexpected action rejection emit a safe stderr diagnostic and set `process.exitCode = 1` without forcing exit. Preserve standard help/version/usage behavior.
4. Put factories in `src/commands/`, operations in `src/services/`. Services take typed inputs; no Commander, `process.argv`, command classes, abstraction layers or DI frameworks. Default to no workspace runtime dependencies. Add one only for a real command and ship its Node-runnable exports and production dependencies; no imports from apps or source-only TS exports.

Teaching example only: `src/commands/build.ts` calls `src/services/build.ts`; a second real command might have a path like `src/commands/deploy.ts`. Generate neither sample command nor deployment behavior by default.

```ts
import { Command, Option } from '@commander-js/extra-typings';
import { buildProject } from '../services/build.js';

export function createBuildCommand() {
  return new Command('build')
    .description('Build the project')
    .argument('<directory>')
    .option('-w, --watch', 'Watch for changes')
    .addOption(
      new Option('--mode <mode>')
        .choices(['development', 'production'] as const)
        .default('production'),
    )
    .action(async (directory, options) => {
      await buildProject(directory, options);
    });
}
```

Prefer `.choices()` for finite values, `.argParser()` for conversion/rejection before action, `.env()` for documented fallback, and `.conflicts()` for incompatible options. Use `.hook('preAction', ...)` only for initialization common to actions, never help/version. Use `.optsWithGlobals()` only for commands that need root options. Don't print secrets.

## Root workflow and portable artifacts

Include CLI in format/lint/typecheck/Knip/test/build; register `src/cli.ts` as a Knip entry and `dist/**` as a Turbo output. Only enabled checkouts add these scripts/targets to help:

| Script | Target | Behavior |
| --- | --- | --- |
| `cli:build` | `make cli-build` | `turbo run build --filter=@repo/cli` through the normal graph. |
| `cli:run` | `make cli-run ARGS='…'` | Build and invoke emitted entry; forward args and child status from the root script. Make defaults unset ARGS to `--help` and fails the recipe on command failure. |
| `cli:package` | `make cli-package` | Build, stage and verify portable folder at `.artifacts/cli/`. |
| `cli:image` | `make cli-image` | Build `packages/cli/Dockerfile` from `.` as `<executable>:local`. |

No cache for invocation/staging; exclude `.artifacts/` from Git, checks, Turbo inputs and Docker contexts. Keep Compose and `make dev` unchanged. Allowlist `dist/` and required runtime assets in manifest `files`. After frozen install and filtered build, use `pnpm --filter @repo/cli --prod deploy --legacy --offline <staging-dir>` with a prepopulated store. Preserve baseline workspace settings. Verify pinned behavior and compare staged resolutions (including runtime transitives and applicable peers/optional deps) to the CLI production closure of the workspace lockfile or its pruned equivalent in Docker. Fail closed if unsupported or drifting. Stage in a fresh sibling directory, verify before replacing the output, clean failures and preserve the previous good folder on failure. Share staging logic with Docker.

The portable folder ships compiled output, manifest and production dependencies. Document `pnpm run cli:run --help` with normal shell quoting for exact args/status, checkout `node packages/cli/dist/cli.js` after build, `node <folder>/dist/cli.js` without pnpm/checkout/cwd dependence, and Docker invocation. Document platform constraints and services/inputs for real commands; help/version require none. No secrets in command examples. Follow [deployment](deployment.md) for the non-root one-shot image and rehearsal. Index **Add a CLI command** with actual factory/service paths, focused tests and root gates; don't copy this recipe.

**Failure and verification:** Vitest uses fresh programs, `.exitOverride()` and captured output. Check inferred args/options, async completion, help/version, defaults, required/missing args, invalid choices, unknown options and safe async failure; invalid input never invokes services. Exercise conversion, env precedence, conflicts and initialization if used. Verify scripts and Make targets, including quoting/failures. Copy the folder away from checkout and any parent `node_modules`; test from a different cwd with pinned Node only. Check locked production closure, bin/shebang and absence of source, dev deps and secrets. Verify a failed repackage preserves good output. Run the non-root image without mounts and check equivalent exit codes, cache split and release failure propagation. With CLI disabled none of its paths, scripts, targets, card, image or release steps exist.

**Official sources:** [Commander](https://github.com/tj/commander.js), [extra-typings](https://github.com/commander-js/extra-typings), [TypeScript NodeNext](https://www.typescriptlang.org/docs/handbook/modules/reference.html), [pnpm deploy](https://pnpm.io/cli/deploy), [Turbo Docker](https://turborepo.dev/docs/guides/tools/docker).
