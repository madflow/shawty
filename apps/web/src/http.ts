import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createAdminHandler } from "@repo/api/server";
import type { LinkStore } from "@repo/api/server";

type Config = {
  publicOrigin: string;
  apiKeys: string[];
  store: LinkStore;
  ready: () => Promise<void>;
};
const digest = (value: string) => createHash("sha256").update(value).digest();
const send = (res: ServerResponse, status: number, body: string) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ message: body }));
};

export function createHttpServer({ publicOrigin, apiKeys, store, ready }: Config) {
  const hashes = apiKeys.map(digest);
  const admin = createAdminHandler();
  async function handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("referrer-policy", "no-referrer");
    const path = req.url?.split("?", 1)[0] ?? "";
    if (path === "/api/rpc" || path.startsWith("/api/rpc/")) {
      if (req.headers.origin !== undefined && req.headers.origin !== publicOrigin)
        return send(res, 403, "Origin denied.");
      const token = /^Bearer ([A-Za-z0-9_-]{32,128})$/i.exec(req.headers.authorization ?? "")?.[1];
      let authorized = 0;
      if (token) {
        const candidate = digest(token);
        for (const hash of hashes) authorized |= Number(timingSafeEqual(candidate, hash));
      }
      if (!authorized) {
        res.setHeader("www-authenticate", "Bearer");
        res.writeHead(401, { "content-type": "application/json" });
        return res.end(
          JSON.stringify({
            json: {
              defined: true,
              code: "UNAUTHORIZED",
              status: 401,
              message: "A valid API key is required.",
            },
          }),
        );
      }
      if (req.method !== "POST") {
        res.setHeader("allow", "POST");
        return send(res, 405, "Method not allowed.");
      }
      if (
        (
          await admin.handle(req, res, {
            prefix: "/api/rpc",
            context: { administrator: true, store, publicOrigin },
          })
        ).matched
      )
        return;
      return send(res, 404, "Not found.");
    }
    const match = /^\/([a-z0-9][a-z0-9_-]{0,62})$/.exec(path);
    if (!match || match[1] === "api") return send(res, 404, "Not found.");
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.setHeader("allow", "GET, HEAD");
      return send(res, 405, "Method not allowed.");
    }
    if (path === "/healthz") return send(res, 200, "OK");
    if (path === "/readyz") {
      try {
        await ready();
      } catch {
        return send(res, 503, "Not ready.");
      }
      return send(res, 200, "Ready.");
    }
    const row = await store.get(match[1]);
    if (!row?.enabled || (row.expiresAt !== null && row.expiresAt.getTime() <= Date.now())) {
      return send(res, 404, "Not found.");
    }
    const target = URL.parse(row.destination);
    if (
      !target ||
      !["http:", "https:"].includes(target.protocol) ||
      target.username ||
      target.password
    ) {
      return send(res, 404, "Not found.");
    }
    res.writeHead(302, { location: target.href });
    res.end();
  }
  return createServer({ requestTimeout: 15_000, headersTimeout: 10_000 }, (req, res) => {
    void handle(req, res).catch(() => {
      console.error("HTTP request failed.");
      if (res.headersSent) res.destroy();
      else send(res, 503, "Service unavailable.");
    });
  });
}
