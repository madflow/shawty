import { z } from "zod";

export function readConfig(env: NodeJS.ProcessEnv) {
  const values = z
    .object({
      DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
      DATABASE_SCHEMA: z.string().optional(),
      PUBLIC_ORIGIN: z
        .url()
        .transform((value) => new URL(value))
        .refine(
          (url) =>
            ["http:", "https:"].includes(url.protocol) &&
            !url.username &&
            !url.password &&
            url.pathname === "/" &&
            !url.search &&
            !url.hash,
        )
        .transform((url) => url.origin),
      SHAWTY_API_KEYS: z
        .string()
        .transform((value) => value.split(","))
        .pipe(
          z
            .array(z.string().regex(/^[A-Za-z0-9_-]{32,128}$/))
            .min(1)
            .max(32),
        ),
      HOST: z.string().min(1).default("127.0.0.1"),
      PORT: z.coerce.number().int().min(1).max(65_535).default(8787),
    })
    .safeParse(env);
  if (!values.success) {
    throw new Error(
      "Invalid configuration: " +
        [...new Set(values.error.issues.map((issue) => issue.path[0]))].join(", "),
    );
  }
  return values.data;
}
