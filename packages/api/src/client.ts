import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractRouterClient } from "@orpc/contract";
import type { contract } from "@repo/contracts/api";

export function createAdminClient(
  origin: string,
  apiKey: string,
): ContractRouterClient<typeof contract> {
  const transport = new RPCLink({
    url: new URL("/api/rpc", origin).href,
    headers: { authorization: `Bearer ${apiKey}` },
    fetch: (request, init) =>
      fetch(request, { ...init, redirect: "error", signal: AbortSignal.timeout(10_000) }),
  });
  return createORPCClient(transport);
}
