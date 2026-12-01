# Decide what to bootstrap

**Use:** First, for every invocation. **Boundary:** Inspect read-only until eligibility and scope are established.

## Procedure

1. Resolve the intended target and Git root, including a possible enclosing repository. Inspect hidden, ignored, untracked, and tracked entries; checking only Git status is insufficient. Accept an empty directory or a newly initialized repo with only Git metadata and starter housekeeping (e.g. README, license, ignore rules). Preserve those files and their content; agree on how to merge conflicting instructions or ignore rules before writing. Do not write into the starter checkout, an existing project, or a handed-off project. Never remove unrelated files to make a target eligible.
2. Record the first real user task, product locale, runtime/host constraints, developer platforms and sandbox limits. Agree on the smallest useful baseline. Ask only unresolved questions that affect layout or requirements: persistence/accounts, private analysis, charts, durable jobs and atomicity, product CLI, Cloudflare role, and deploy target. No host selected means local rehearsal only.
3. Check official support matrices, package identity, stable tags, peer ranges, runtime versions and base images before scaffolding. Pin exact supported Node LTS and pnpm, tool versions, and stable image versions/digests; pin Python/uv when enabled. Commit lockfiles. Do not use prereleases to make an incompatible stack appear to work. Review generator changes before merging; no unnecessary example code.
4. Use English for technical identifiers, schema/API names, tests, developer docs, logs and diagnostics. Localize user-facing copy, accessible labels and safe errors; keep machine-readable codes stable. Lead docs and UI with the action, group related info, and keep essential conditions next to the decision. Avoid filler.
5. Keep secrets out of Git, logs and images. Use safe templates, ignored local config, and runtime injection; separate local, test, staging and production. Keep network, browser/OS permissions, and container prerequisites distinct from writable checkout paths.

**Stop or report:** If scope conflicts with a hard requirement (such as atomic enqueue without approved PostgreSQL), stop on that requirement. If a pinned stable pairing or prerequisite is unavailable, state the incompatibility and exact checks blocked; never imply they passed.

**Verify:** Check refusal on an already populated disposable target and preservation of housekeeping on an eligible one. Record capability choices, verified versions, and remaining external requirements before handoff.

**Official sources:** [Node releases](https://nodejs.org/en/about/previous-releases), [pnpm installation](https://pnpm.io/installation), [Agent Skills specification](https://agentskills.io/specification).
