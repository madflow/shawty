import { ORPCError } from "@orpc/client";
import { createAdminClient } from "@repo/api/client";

export class CliError extends Error {}

export function connect(origin: string, key: string | undefined) {
  const url = URL.parse(origin);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url?.hostname ?? "");
  if (
    !url ||
    (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new CliError(
      "Set --server or SHAWTY_SERVER to an HTTPS origin (HTTP is allowed for loopback only).",
    );
  }
  if (!key || !/^[A-Za-z0-9_-]{32,128}$/.test(key))
    throw new CliError("Set SHAWTY_API_KEY to a valid API key.");
  return createAdminClient(url.origin, key).links;
}

export function failureMessage(error: unknown) {
  if (error instanceof CliError) return error.message;
  if (error instanceof ORPCError) {
    switch (error.code) {
      case "UNAUTHORIZED":
        return "API key rejected.";
      case "BAD_REQUEST":
        return "Invalid link input. Check the URL, slug, cursor or expiration.";
      case "NOT_FOUND":
        return "Link not found.";
      case "CONFLICT":
        return "That slug is already in use.";
      default:
        return "The API could not complete the request.";
    }
  }
  return "Could not reach the API or complete the request.";
}
