import { oc } from "@orpc/contract";
import { z } from "zod";

export const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,62}$/)
  .refine((value) => !["api", "healthz", "readyz"].includes(value), "Reserved slug");
const destination = z
  .string()
  .max(2048)
  .regex(/^https?:\/\//i)
  .url()
  .refine((value) => {
    const url = URL.parse(value);
    return !!url && !url.username && !url.password && url.href.length <= 2048;
  }, "Use an absolute HTTP(S) URL without credentials")
  .transform((value) => new URL(value).href);
const expiry = z.iso.datetime({ offset: true });
const link = z.strictObject({
  slug,
  destination,
  enabled: z.boolean(),
  expiresAt: expiry.nullable(),
  shortUrl: z.url(),
  createdAt: expiry,
  updatedAt: expiry,
});
const ref = z.strictObject({ slug });
const patch = z
  .strictObject({
    destination: destination.optional(),
    enabled: z.boolean().optional(),
    expiresAt: expiry.nullable().optional(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    "Supply at least one change",
  );

const admin = oc.errors({
  UNAUTHORIZED: { message: "A valid API key is required." },
  INTERNAL_SERVER_ERROR: { message: "The service could not complete the request." },
});
const found = admin.errors({ NOT_FOUND: { message: "Link not found." } });
export const contract = {
  links: {
    create: admin
      .errors({ CONFLICT: { message: "That slug is already in use." } })
      .input(
        z.strictObject({
          slug: slug.optional(),
          destination,
          expiresAt: expiry.nullable().optional(),
        }),
      )
      .output(link),
    list: admin
      .input(
        z.strictObject({
          after: slug.optional(),
          limit: z.number().int().min(1).max(100).default(25),
          enabled: z.boolean().optional(),
        }),
      )
      .output(z.strictObject({ links: z.array(link), nextCursor: slug.nullable() })),
    get: found.input(ref).output(link),
    update: found.input(z.strictObject({ slug, patch })).output(link),
    delete: found.input(ref).output(z.strictObject({ slug, deleted: z.literal(true) })),
  },
};
