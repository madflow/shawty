import { createHash, timingSafeEqual } from "node:crypto";
import { createAdaptorServer } from "@hono/node-server";
import type { HttpBindings, Http2Bindings } from "@hono/node-server";
import { createAdminHandler } from "@repo/api/server";
import type { LinkStore } from "@repo/api/server";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";

type Config = {
  publicOrigin: string;
  apiKeys: string[];
  store: LinkStore;
  ready: () => Promise<void>;
};
const digest = (value: string) => createHash("sha256").update(value).digest();
const rpcPrefix = "/api/rpc";
const rpcPath = `${rpcPrefix}/*`;

export function createHttpServer({ publicOrigin, apiKeys, store, ready }: Config) {
  const hashes = apiKeys.map(digest);
  const admin = createAdminHandler();
  const app = new Hono<{ Bindings: HttpBindings | Http2Bindings }>({
    // Match the original request target, not a decoded or normalized slug.
    getPath: (_request, options) => options?.env?.incoming.url?.split("?", 1)[0] ?? "",
  });

  app.use("*", async (c, next) => {
    await next();
    c.header("cache-control", "no-store");
    c.header("x-content-type-options", "nosniff");
    c.header("referrer-policy", "no-referrer");
  });
  app.notFound((c) => c.json({ message: "Not found." }, 404));
  app.onError((_error, c) => {
    console.error("HTTP request failed.");
    return c.json({ message: "Service unavailable." }, 503);
  });

  app.use(rpcPath, async (c, next) => {
    const origin = c.req.header("origin");
    if (origin !== undefined && origin !== publicOrigin)
      return c.json({ message: "Origin denied." }, 403);
    const token = /^Bearer ([A-Za-z0-9_-]{32,128})$/i.exec(
      c.req.header("authorization") ?? "",
    )?.[1];
    let authorized = 0;
    if (token) {
      const candidate = digest(token);
      for (const hash of hashes) authorized |= Number(timingSafeEqual(candidate, hash));
    }
    if (!authorized) {
      return c.json(
        {
          json: {
            defined: true,
            code: "UNAUTHORIZED",
            status: 401,
            message: "A valid API key is required.",
          },
        },
        401,
        { "www-authenticate": "Bearer", "content-type": "application/json" },
      );
    }
    if (c.req.method !== "POST")
      return c.json({ message: "Method not allowed." }, 405, { allow: "POST" });
    await next();
  });
  app.post(
    rpcPath,
    bodyLimit({
      maxSize: 16_384,
      onError: (c) =>
        c.json(
          {
            json: {
              defined: false,
              code: "PAYLOAD_TOO_LARGE",
              status: 413,
              message: "Payload Too Large",
            },
          },
          413,
        ),
    }),
    async (c) => {
      const result = await admin.handle(c.req.raw, {
        prefix: rpcPrefix,
        context: { administrator: true, store, publicOrigin },
      });
      return result.matched ? result.response : c.notFound();
    },
  );

  app.all("/:slug", async (c) => {
    const slug = c.req.path.slice(1);
    if (!/^[a-z0-9][a-z0-9_-]{0,62}$/.test(slug) || slug === "api") return c.notFound();
    if (c.req.method !== "GET" && c.req.method !== "HEAD")
      return c.json({ message: "Method not allowed." }, 405, { allow: "GET, HEAD" });
    if (slug === "healthz") return c.json({ message: "OK" });
    if (slug === "readyz") {
      try {
        await ready();
      } catch {
        return c.json({ message: "Not ready." }, 503);
      }
      return c.json({ message: "Ready." });
    }
    const row = await store.get(slug);
    if (!row?.enabled || (row.expiresAt !== null && row.expiresAt.getTime() <= Date.now()))
      return c.notFound();
    const target = URL.parse(row.destination);
    if (
      !target ||
      !["http:", "https:"].includes(target.protocol) ||
      target.username ||
      target.password
    )
      return c.notFound();
    return c.redirect(target.href, 302);
  });

  return createAdaptorServer({
    fetch: app.fetch,
    serverOptions: { requestTimeout: 15_000, headersTimeout: 10_000 },
  });
}
