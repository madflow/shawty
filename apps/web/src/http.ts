import { createHash, timingSafeEqual } from "node:crypto";
import { createAdaptorServer } from "@hono/node-server";
import type { HttpBindings, Http2Bindings } from "@hono/node-server";
import { createAdminHandler } from "@repo/api/server";
import type { LinkStore } from "@repo/api/server";
import { slug as slugSchema } from "@repo/contracts/api";
import { Hono } from "hono";
import { bearerAuth } from "hono/bearer-auth";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { methodNotAllowed } from "hono/method-not-allowed";
import { secureHeaders } from "hono/secure-headers";

type Config = {
  publicOrigin: string;
  apiKeys: string[];
  store: LinkStore;
  ready: () => Promise<void>;
};
const digest = (value: string) => createHash("sha256").update(value).digest();
const rpcPrefix = "/api/rpc";
const rpcPath = `${rpcPrefix}/*`;
const unauthorized = {
  wwwAuthenticateHeader: "Bearer",
  message: () =>
    Response.json(
      {
        json: {
          defined: true,
          code: "UNAUTHORIZED",
          status: 401,
          message: "A valid API key is required.",
        },
      },
      { status: 401 },
    ),
};

export function createHttpServer({ publicOrigin, apiKeys, store, ready }: Config) {
  const hashes = apiKeys.map(digest);
  const admin = createAdminHandler();
  const app = new Hono<{ Bindings: HttpBindings | Http2Bindings }>({
    // Match the original request target, not a decoded or normalized slug.
    getPath: (_request, options) => options?.env?.incoming.url?.split("?", 1)[0] ?? "",
  });

  app.use(
    "*",
    // Keep the existing header policy for the API and public redirects.
    secureHeaders({
      referrerPolicy: true,
      xContentTypeOptions: true,
      crossOriginResourcePolicy: false,
      crossOriginOpenerPolicy: false,
      originAgentCluster: false,
      strictTransportSecurity: false,
      xDnsPrefetchControl: false,
      xDownloadOptions: false,
      xFrameOptions: false,
      xPermittedCrossDomainPolicies: false,
      xXssProtection: false,
    }),
    async (c, next) => {
      await next();
      c.header("cache-control", "no-store");
    },
  );
  app.notFound((c) => c.json({ message: "Not found." }, 404));
  app.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse();
    console.error("HTTP request failed.");
    return c.json({ message: "Service unavailable." }, 503);
  });

  app.use(
    rpcPath,
    async (c, next) => {
      const origin = c.req.header("origin");
      if (origin !== undefined && origin !== publicOrigin)
        return c.json({ message: "Origin denied." }, 403);
      await next();
    },
    bearerAuth({
      noAuthenticationHeader: unauthorized,
      invalidAuthenticationHeader: unauthorized,
      invalidToken: unauthorized,
      verifyToken: (token, c) => {
        // Hono trims leading whitespace from the token; keep accepting exactly one separator space.
        if (c.req.header("authorization")?.slice("Bearer ".length) !== token) return false;
        if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) return false;
        const candidate = digest(token);
        let authorized = 0;
        for (const hash of hashes) authorized |= Number(timingSafeEqual(candidate, hash));
        return authorized === 1;
      },
    }),
    methodNotAllowed({
      app,
      onMethodNotAllowed: (c, methods) =>
        c.json({ message: "Method not allowed." }, 405, { allow: methods.join(", ") }),
    }),
  );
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
    if (slug !== "healthz" && slug !== "readyz" && !slugSchema.safeParse(slug).success)
      return c.notFound();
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
