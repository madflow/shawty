CREATE TABLE "links" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text NOT NULL,
	"destination" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "links_slug_unique" UNIQUE("slug"),
	CONSTRAINT "links_id_uuidv7" CHECK (uuid_extract_version("links"."id") IS NOT DISTINCT FROM 7),
	CONSTRAINT "links_slug_valid" CHECK ("links"."slug" COLLATE "C" ~ '^[a-z0-9][a-z0-9_-]{0,62}$' AND "links"."slug" NOT IN ('api', 'healthz', 'readyz'))
);
