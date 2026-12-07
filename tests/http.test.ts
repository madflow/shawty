import type { AddressInfo } from "node:net";
import { once } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHttpServer } from "../apps/web/src/http.js";
import { readConfig } from "../apps/web/src/config.js";
import { createAdminClient } from "../packages/api/src/client.js";
import { createAdminCaller } from "../packages/api/src/server.js";
import type { LinkStore } from "../packages/api/src/server.js";

const key = "a".repeat(64);
const rotated = "b".repeat(64);
const publicOrigin = "https://s.example.com";

function memoryStore() {
  const links = new Map<string, NonNullable<Awaited<ReturnType<LinkStore["get"]>>>>();
  const now = new Date("2026-01-01T00:00:00Z");
  return {
    insert: vi.fn<LinkStore["insert"]>(async (input) => {
      if (links.has(input.slug)) return undefined;
      const row = { ...input, enabled: true, createdAt: now, updatedAt: now };
      links.set(input.slug, row);
      return row;
    }),
    get: vi.fn<LinkStore["get"]>(async (slug) => links.get(slug)),
    list: vi.fn<LinkStore["list"]>(async (opts) =>
      [...links.values()]
        .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
        .filter(
          (row) =>
            (!opts.after || row.slug > opts.after) &&
            (opts.enabled === undefined || row.enabled === opts.enabled),
        )
        .slice(0, opts.limit),
    ),
    update: vi.fn<LinkStore["update"]>(async (slug, patch) => {
      const row = links.get(slug);
      if (!row) return undefined;
      const updated = { ...row, ...patch };
      links.set(slug, updated);
      return updated;
    }),
    delete: vi.fn<LinkStore["delete"]>(async (slug) => links.delete(slug)),
  } satisfies LinkStore;
}

describe("headless service", () => {
  let store: ReturnType<typeof memoryStore>;
  let ready: ReturnType<typeof vi.fn<() => Promise<void>>>;
  let server: ReturnType<typeof createHttpServer>;
  let origin: string;

  beforeEach(async () => {
    store = memoryStore();
    ready = vi.fn(async () => {});
    server = createHttpServer({ publicOrigin, apiKeys: [key, rotated], store, ready });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  });

  it("denies missing/invalid keys and cross-origin calls before accessing storage", async () => {
    await expect(createAdminClient(origin, "").links.list({})).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(createAdminClient(origin, "z".repeat(64)).links.list({})).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    for (const authorization of ["", `Bearer ${key}`]) {
      const foreign = await fetch(origin + "/api/rpc/links/list", {
        method: "POST",
        headers: {
          authorization,
          origin: "https://other.example.com",
          "content-type": "application/json",
        },
        body: '{"json":{}}',
      });
      expect(foreign.status).toBe(403);
    }
    expect(store.list).not.toHaveBeenCalled();
    await expect(createAdminClient(origin, rotated).links.list({})).resolves.toEqual({
      links: [],
      nextCursor: null,
    });
    await expect(
      createAdminCaller({ store, publicOrigin, administrator: false }).links.list({}),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("validates destinations, slug, pagination and nonempty patches", async () => {
    const { links } = createAdminClient(origin, key);
    for (const destination of [
      "javascript:alert(1)",
      "https://name:password@example.org/",
      "/local",
    ]) {
      await expect(links.create({ destination })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    for (const slug of ["", "api", "healthz", "readyz", "a".repeat(256), "für", "a/b", "a.b"]) {
      await expect(
        links.create({ destination: "https://example.org", slug }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    await expect(links.list({ limit: 101 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(links.update({ slug: "valid", patch: {} })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(store.insert).not.toHaveBeenCalled();
    expect(store.update).not.toHaveBeenCalled();
  });

  it("protects the RPC mount and rejects unsupported methods", async () => {
    const base = origin + "/api/rpc";
    const anonymous = await fetch(base, { method: "POST" });
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get("www-authenticate")).toBe("Bearer");
    for (const authorization of [`Basic ${key}`, `Bearer  ${key}`, `Bearer ${key}.`]) {
      const denied = await fetch(base, { method: "POST", headers: { authorization } });
      expect(denied.status).toBe(401);
      expect(denied.headers.get("www-authenticate")).toBe("Bearer");
      expect(denied.headers.get("cache-control")).toBe("no-store");
      expect(denied.headers.get("x-content-type-options")).toBe("nosniff");
      expect(denied.headers.get("referrer-policy")).toBe("no-referrer");
      expect(await denied.json()).toMatchObject({ json: { code: "UNAUTHORIZED", status: 401 } });
    }
    const headers = { authorization: `bEaReR ${key}` };
    for (const url of [base, base + "/links/list"]) {
      for (const method of ["GET", "HEAD"]) {
        const denied = await fetch(url, { method, headers });
        expect(denied.status).toBe(405);
        expect(denied.headers.get("allow")).toBe("POST");
      }
    }
    expect((await fetch(base, { method: "POST", headers })).status).toBe(404);
    expect(store.list).not.toHaveBeenCalled();
  });

  it("limits both fixed-length and chunked admin request bodies", async () => {
    const url = origin + "/api/rpc/links/create";
    const headers = { authorization: `Bearer ${key}`, "content-type": "application/json" };
    const post = { headers, method: "POST" };
    const oversized = JSON.stringify({
      json: { destination: "https://example.org/" + "a".repeat(17_000) },
    });
    const fixed = await fetch(url, { ...post, body: oversized });
    expect(fixed.status).toBe(413);
    const chunked = (value: string) => {
      const init = {
        ...post,
        duplex: "half",
        body: new ReadableStream<Uint8Array>({
          start(controller) {
            const encoder = new TextEncoder();
            controller.enqueue(encoder.encode(value.slice(0, 100)));
            controller.enqueue(encoder.encode(value.slice(100)));
            controller.close();
          },
        }),
      };
      return fetch(url, init);
    };
    expect((await chunked(oversized)).status).toBe(413);
    expect(store.insert).not.toHaveBeenCalled();
    const created = await chunked(JSON.stringify({ json: { destination: "https://example.org" } }));
    expect(created.status).toBe(200);
    expect(created.headers.get("cache-control")).toBe("no-store");
    expect(created.headers.get("x-content-type-options")).toBe("nosniff");
    expect(created.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("creates, paginates, redirects, disables, updates and deletes a link", async () => {
    const { links } = createAdminClient(origin, key);
    const link = await links.create({ slug: "demo", destination: "https://example.org?q=1" });
    expect(link.shortUrl).toBe(publicOrigin + "/demo");
    expect(await links.get({ slug: "demo" })).toEqual(link);
    await expect(
      links.create({ slug: "demo", destination: link.destination }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await links.create({
      slug: "expired",
      destination: link.destination,
      expiresAt: "2000-01-01T00:00:00Z",
    });
    const first = await links.list({ limit: 1 });
    expect(first).toEqual({ links: [link], nextCursor: "demo" });
    expect((await links.list({ after: "demo", limit: 1 })).links[0].slug).toBe("expired");

    const redirect = await fetch(origin + "/demo?do-not-append", {
      redirect: "manual",
      method: "HEAD",
    });
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get("location")).toBe("https://example.org/?q=1");
    expect(redirect.headers.get("cache-control")).toBe("no-store");
    expect(await redirect.text()).toBe("");
    for (const path of ["/expired", "/%64emo", "/demo/"]) {
      expect((await fetch(origin + path, { redirect: "manual" })).status).toBe(404);
    }

    await links.update({ slug: "demo", patch: { enabled: false } });
    expect((await fetch(origin + "/demo")).status).toBe(404);
    expect((await links.list({ enabled: false })).links).toHaveLength(1);
    await links.update({
      slug: "expired",
      patch: { expiresAt: null, destination: "https://example.net" },
    });
    expect((await fetch(origin + "/expired", { redirect: "manual" })).headers.get("location")).toBe(
      "https://example.net/",
    );
    await links.delete({ slug: "demo" });
    await expect(links.get({ slug: "demo" })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("redirects case-sensitive slugs with up to 255 URL-safe ASCII characters", async () => {
    const { links } = createAdminClient(origin, key);
    const longSlug = "-A" + "_0x".repeat(84) + "Z";
    const cases = [
      { slug: "Demo", destination: "https://example.org/upper" },
      { slug: "demo", destination: "https://example.org/lower" },
      { slug: "_", destination: "https://example.org/underscore" },
      { slug: longSlug, destination: "https://example.org/long" },
    ];
    expect(longSlug).toHaveLength(255);
    for (const input of cases) {
      expect((await links.create(input)).shortUrl).toBe(publicOrigin + "/" + input.slug);
      const response = await fetch(origin + "/" + input.slug, { redirect: "manual" });
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(input.destination);
    }
    const { nextCursor } = await links.list({ limit: 2 });
    expect(nextCursor).toBe("Demo");
    expect((await links.list({ after: "Demo" })).links.map(({ slug }) => slug)).toEqual([
      "_",
      "demo",
    ]);
    for (const path of ["/DEMO", "/%44emo", "/" + longSlug + "Z"]) {
      expect((await fetch(origin + path, { redirect: "manual" })).status).toBe(404);
    }
  });

  it("keeps internal failures private and separates readiness from liveness", async () => {
    store.list.mockRejectedValueOnce(new Error("private database data"));
    await expect(createAdminClient(origin, key).links.list({})).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "Internal server error",
    });
    expect((await fetch(origin + "/")).status).toBe(404);
    ready.mockRejectedValueOnce(new Error("private connection"));
    expect((await fetch(origin + "/readyz")).status).toBe(503);
    expect((await fetch(origin + "/healthz")).status).toBe(200);
  });

  it("retries generated slug collisions", async () => {
    store.insert.mockResolvedValueOnce(undefined);
    const link = await createAdminCaller({ store, publicOrigin, administrator: true }).links.create(
      { destination: "https://example.org" },
    );
    expect(link.slug).toMatch(/^[a-z0-9]{8}$/);
    expect(store.insert).toHaveBeenCalledTimes(2);
  });
});

it("reports only configuration field names when invalid", () => {
  expect(() =>
    readConfig({
      DATABASE_URL: "private-db",
      SHAWTY_API_KEYS: "private-key",
      PUBLIC_ORIGIN: "https://example.org/path",
    }),
  ).toThrow(/^Invalid configuration: DATABASE_URL, PUBLIC_ORIGIN, SHAWTY_API_KEYS$/);
});
