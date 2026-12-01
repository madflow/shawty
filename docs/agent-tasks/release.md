# Release and rollback

The [Docker workflow](../../.github/workflows/docker-publish.yml) builds all three images on PRs to `main` without publishing. Pushes to `main`, `v*.*.*` tags, and scheduled runs publish and sign `ghcr.io/<owner>/<repo>` (web), `ghcr.io/<owner>/<repo>-migrations`, and `ghcr.io/<owner>/<repo>-cli`. It uses the repository's `GITHUB_TOKEN` and GitHub's OIDC token; no host-side Node, pnpm, database setup, or custom registry secret is needed. The workflow does not deploy or run migrations.

1. Confirm approval, target architecture, hostname, secrets, backup/restore point and known-good image references. Keep old web and migration artifacts available.
2. Run `make check`, `make test`, `make build`, then `pnpm release:build` and `pnpm release:rehearse`. `.artifacts/release.env` records tags and local image IDs. Rehearsal refuses changed tags and cleans up its own Compose project. For a registry-backed rollout pin approved digests; don't rebuild.
3. Follow the [VPS commands](../../README.md#vps-deployment). Apply only reviewed, backward-compatible migrations explicitly; a nonzero migration blocks rollout. Keep compatible old API behavior while clients may overlap.
4. Run `node scripts/verify.mjs https://<approved-host>` and the CLI `list` with target credentials. Verify DNS, TLS and an approved test redirect. Local rehearsal is not target verification.
5. Roll back the web image reference and recreate `web` only if the previous revision is compatible with the applied schema. Verify again. If not compatible, use an approved forward fix or backup recovery plan; rolling back an image does not reverse database changes.
