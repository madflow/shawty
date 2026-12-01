# Web app

**Use:** Every project. **Boundary:** TanStack Start owns rendering, routing and HTTP adapters, not another application API.

## Procedure

1. Set up strict TypeScript, React, and a stable supported TanStack Start runtime. Use TanStack Router file routes, full-document streaming SSR and a minimal app shell for the actual product task. Document justified per-route SSR exceptions. Colocate features and leave the routes and loaders thin.
2. Parse search params with Zod; keep server-only imports behind the supported Start boundary. On the server, loaders use the request-scoped in-process oRPC caller; in the browser use the typed HTTP client. Use Start server routes for the RPC adapter and protocol endpoints (e.g. auth or readiness), not parallel server functions for application data. See [API](api.md).
3. Add TanStack Query only for shared caches, refresh, optimistic changes or deliberate invalidation. Use compatible oRPC integration, stable keys and a query client per SSR request; do not share user data across requests. Add Table for substantive table interactions and Form for interactive forms only.
4. Add the page-route task card with actual paths, search validation, where loader dependencies come from and verification.

**Failure and verification:** Check initial HTML without JS and the hydrated route, including relevant localized loading, error and empty states. Assert a working production browser journey and inspect build boundaries for secrets and server code. If SSR diverges or streaming fails through the release proxy, fix or document a justified route exception; never silently disable SSR.

**Official sources:** [TanStack Start](https://tanstack.com/start/latest/docs/framework/react/overview), [Router](https://tanstack.com/router/latest/docs/framework/react/overview), [Query](https://tanstack.com/query/latest/docs/framework/react/overview), [Table](https://tanstack.com/table/latest/docs/overview), [Form](https://tanstack.com/form/latest/docs/overview), [Zod](https://zod.dev/).
