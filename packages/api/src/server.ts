import { randomInt } from "node:crypto";
import { implement, createRouterClient } from "@orpc/server";
import { BodyLimitPlugin, RPCHandler } from "@orpc/server/node";
import { contract } from "@repo/contracts/api";

type StoredLink = {
  slug: string;
  destination: string;
  enabled: boolean;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};
export type LinkStore = {
  insert(
    input: Pick<StoredLink, "slug" | "destination" | "expiresAt">,
  ): Promise<StoredLink | undefined>;
  get(slug: string): Promise<StoredLink | undefined>;
  list(options: { after?: string; enabled?: boolean; limit: number }): Promise<StoredLink[]>;
  update(
    slug: string,
    patch: Partial<Pick<StoredLink, "destination" | "enabled" | "expiresAt">>,
  ): Promise<StoredLink | undefined>;
  delete(slug: string): Promise<boolean>;
};

type Context = { administrator: boolean; store: LinkStore; publicOrigin: string };
const wireLink = (row: StoredLink, origin: string) => ({
  slug: row.slug,
  destination: row.destination,
  enabled: row.enabled,
  shortUrl: new URL("/" + row.slug, origin).href,
  expiresAt: row.expiresAt?.toISOString() ?? null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

const api = implement(contract).$context<Context>();
const admin = api.use(
  api.middleware(({ context, next, errors }) => {
    if (!context.administrator) throw errors.UNAUTHORIZED();
    return next();
  }),
);
const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
const randomSlug = () =>
  Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join("");

const router = admin.router({
  links: {
    create: api.links.create.handler(async ({ context, input, errors }) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const row = await context.store.insert({
          slug: input.slug ?? randomSlug(),
          destination: input.destination,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        });
        if (row) return wireLink(row, context.publicOrigin);
        if (input.slug) throw errors.CONFLICT();
      }
      throw errors.INTERNAL_SERVER_ERROR();
    }),
    list: api.links.list.handler(async ({ input, context }) => {
      const rows = await context.store.list({ ...input, limit: input.limit + 1 });
      const page = rows.slice(0, input.limit);
      return {
        links: page.map((row) => wireLink(row, context.publicOrigin)),
        nextCursor: rows.length > input.limit ? (page.at(-1)?.slug ?? null) : null,
      };
    }),
    get: api.links.get.handler(async ({ input, context, errors }) => {
      const row = await context.store.get(input.slug);
      if (!row) throw errors.NOT_FOUND();
      return wireLink(row, context.publicOrigin);
    }),
    update: api.links.update.handler(async ({ input, context, errors }) => {
      const { expiresAt, ...fields } = input.patch;
      const patch =
        expiresAt === undefined
          ? fields
          : { ...fields, expiresAt: expiresAt ? new Date(expiresAt) : null };
      const row = await context.store.update(input.slug, patch);
      if (!row) throw errors.NOT_FOUND();
      return wireLink(row, context.publicOrigin);
    }),
    delete: api.links.delete.handler(async ({ input, context, errors }) => {
      if (!(await context.store.delete(input.slug))) throw errors.NOT_FOUND();
      return { slug: input.slug, deleted: true };
    }),
  },
});

export const createAdminCaller = (context: Context) => createRouterClient(router, { context });
export const createAdminHandler = () =>
  new RPCHandler(router, {
    plugins: [new BodyLimitPlugin({ maxBodySize: 16_384 })],
  });
