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
        .sort((a, b) => a.slug.localeCompare(b.slug))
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
    const foreign = await fetch(origin + "/api/rpc/links/list", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, origin: "https://other.example.com" },
    });
    expect(foreign.status).toBe(403);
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
    await expect(
      links.create({ destination: "https://example.org", slug: "readyz" }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(links.list({ limit: 101 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(links.update({ slug: "valid", patch: {} })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(store.insert).not.toHaveBeenCalled();
    expect(store.update).not.toHaveBeenCalled();
  });

  it("rejects oversized admin bodies and non-POST admin methods", async () => {
    const url = origin + "/api/rpc/links/create";
    const headers = { authorization: `Bearer ${key}`, "content-type": "application/json" };
    const get = await fetch(url, { headers });
    expect(get.status).toBe(405);
    expect(get.headers.get("allow")).toBe("POST");
    const large = await fetch(url, {
      headers,
      method: "POST",
      body: JSON.stringify({ json: { destination: "https://example.org/" + "a".repeat(17_000) } }),
    });
    expect(large.status).toBe(413);
    expect(store.insert).not.toHaveBeenCalled();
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
    expect((await fetch(origin + "/expired")).status).toBe(404);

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
