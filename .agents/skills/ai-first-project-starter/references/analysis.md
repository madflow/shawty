# Private Python analysis

**Use:** The product needs Python analysis, not event analytics. **Boundary:** FastAPI is private; browser never calls it or imports its generated contract.

## Procedure

1. Use `apps/analysis` with thin `@repo/analysis` pnpm task wrapper, stable pinned Python/FastAPI/Pydantic/uv/Ruff/pytest and pandas only for tabular work. Commit `uv.lock`; use locked sync and own test/lint commands. Build a container only as described in [deployment](deployment.md).
2. Author a bounded private FastAPI contract: authorize service-to-service requests, bound datasets or approve references, cap responses and timeouts, prohibit arbitrary paths/URLs. No direct DB access by default; approved exceptions are read-only. Slow jobs need an agreed execution/result contract.
3. Export OpenAPI deterministically offline from the app with no server/network/DB necessary; pin stable openapi-typescript and generate and commit types beside the private server adapter in `@repo/api`. Provide explicit regenerate and non-writing drift commands (e.g. generate into temporary space and compare); include drift and Ruff in `make check`. Do not create `packages/analysis-client` or put types in shared contracts.
4. Inject credentials and adapter config into approved server handlers. Web and worker go through oRPC procedures. The analysis card links actual private adapter, generated types, schema source and exact regenerate/check commands. Distinguish this contract from oRPC changes and page routes.

**Failure and verification:** Test bounds, malformed requests/responses, authorization, timeout and safe errors through the API boundary, plus real connectivity in release rehearsal. Change the private schema in a disposable fixture to prove offline drift fails without services. Inspect browser output for missing private artifacts. Do not fetch a live spec for the static gate.

**Official sources:** [FastAPI OpenAPI](https://fastapi.tiangolo.com/how-to/extending-openapi/), [Pydantic](https://docs.pydantic.dev/), [uv](https://docs.astral.sh/uv/), [Ruff](https://docs.astral.sh/ruff/), [pytest](https://docs.pytest.org/), [pandas](https://pandas.pydata.org/docs/), [openapi-typescript](https://openapi-ts.dev/).
