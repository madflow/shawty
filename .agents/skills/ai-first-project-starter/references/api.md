# Add an API procedure

**Use:** Every project for the oRPC wiring; add procedures only for a real operation. **Boundary:** A page route renders UI; an oRPC procedure implements a product operation; a private FastAPI contract change follows [analysis](analysis.md). Do not expose REST or OpenAPI for oRPC by default.

## Procedure

1. Define the contract by feature in `@repo/contracts/api` (`packages/contracts`) with stable compatible `@orpc/contract` and Zod. Specify wire inputs, outputs and explicitly exposed error shapes/codes; infer types rather than duplicating them.
2. Implement it in `@repo/api` with oRPC's contract-first implementation API. Own business logic, explicit public/session/worker policy, resource authorization, safe error mapping, and outbound adapters here. Coordinate through injected server-side persistence, queue producers or adapters. A shared contract does not register a procedure or grant access.
3. Choose and explicitly compose the browser or worker surface. Web mounts **only** the browser router at the same-origin `/api/rpc` Start HTTP adapter. `@repo/api/client` contains a typed fetch client scoped to that surface, with no server imports; browser callers may also import shared schemas. Keep worker-only procedures off HTTP. The worker and web SSR use server-only `@repo/api/server` typed in-process factories, not loopback HTTP; SSR uses the browser surface.
4. Construct context from validated app config, injected dependencies and the current request identity or trusted worker runtime identity. Scope workers to approved operations and authorize against validated job data and server-side checks; payloads never establish permissions or identity. Enforce the same validation, authorization and safe error mapping across transports. Reject cross-origin browser mutations. Return stable codes without internals, localize safe UI copy and retain safe diagnostics.
5. Run focused tests and root gates; document actual files/commands in the API card. Add no demo endpoints to prove the wiring; use disposable contract fixtures when no product procedure exists.

## Ownership and verification

- Publish source-first named subpaths: `@repo/contracts/api` always, `@repo/contracts/jobs` only with durable jobs; add others only for concrete cross-boundary contracts. No omnibus barrel. Contracts are browser-safe, with stable schema/contract libraries only: no workspace deps, handlers, config, network, DB clients or import-time side effects. Keep DB/auth/UI/env/private validators with their owners. Keep generated FastAPI types in the private server adapter in `@repo/api`, not contracts.
- `@repo/api` owns routers, client factories, context, handlers and adapters. No app imports, environment reads or connections created on import. Web and worker features call the API instead of bypassing it. Auth SDK/handlers, health/readiness endpoints, migrations/connections and queue runtime plumbing are separate.
- Check contract/client and handler types including intentional failures in a disposable fixture. Test invalid inputs and outputs, stable safe errors, ownership when enabled, same procedure in-process and over HTTP, cross-origin rejection, and absence of worker-only calls from HTTP. With workers, check denied unapproved calls and calls succeeding without web. Check that the production browser build excludes server code, secrets, DB/auth implementations and private adapters/types. Use `make check`, `make test`, `make build`, `make test-e2e` and conditional `make test-integration`.

**Failure:** Access neither defaults to public nor widens on another transport. If a browser import reaches an implementation or two surfaces diverge, fix composition and tests before release.

**Official sources:** [oRPC contract-first](https://orpc.dev/docs/contract-first/define-contract), [oRPC client](https://orpc.dev/docs/client/client-side), [oRPC RPC handler](https://orpc.dev/docs/rpc-handler), [Zod](https://zod.dev/).
