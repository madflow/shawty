import { Command, InvalidArgumentError, Option } from "@commander-js/extra-typings";
import { CliError, connect } from "../services/admin.js";

type Globals = { server: string; json?: boolean };
type Admin = ReturnType<typeof connect>;
type Link = Awaited<ReturnType<Admin["get"]>>;
const pageSize = (input: string) => {
  const value = Number(input);
  if (!/^\d+$/.test(input) || value < 1 || value > 100)
    throw new InvalidArgumentError("Use a page size from 1 to 100.");
  return value;
};
const output = (value: unknown) => console.log(JSON.stringify(value));
function context(command: { optsWithGlobals(): unknown }) {
  const options = command.optsWithGlobals() as Globals;
  return { admin: connect(options.server, process.env.SHAWTY_API_KEY), json: options.json };
}
function details(link: Link) {
  return `${link.shortUrl} → ${link.destination} (${link.enabled ? "enabled" : "disabled"}${link.expiresAt ? `, expires ${link.expiresAt}` : ""})`;
}
export function createLinkCommand() {
  return new Command("create")
    .description("Create a short link")
    .argument("<url>", "HTTP(S) destination")
    .option("--slug <slug>", "Choose a custom slug")
    .option("--expires-at <timestamp>", "ISO 8601 timestamp with timezone")
    .action(async (destination, opts, command) => {
      const { admin, json } = context(command);
      const link = await admin.create({ destination, slug: opts.slug, expiresAt: opts.expiresAt });
      if (json) output(link);
      else console.log(link.shortUrl);
    });
}
export function listLinksCommand() {
  return new Command("list")
    .description("List links sorted by slug")
    .option("--limit <count>", "Page size", pageSize, 25)
    .option("--after <slug>", "Cursor from the previous page")
    .option("--all", "Automatically fetch every page")
    .addOption(
      new Option("--state <state>", "Filter by enabled flag").choices([
        "enabled",
        "disabled",
      ] as const),
    )
    .action(async (opts, command) => {
      const { admin, json } = context(command);
      let after = opts.after;
      const all: Link[] = [];
      do {
        const page = await admin.list({
          after,
          limit: opts.limit,
          enabled: opts.state === undefined ? undefined : opts.state === "enabled",
        });
        if (json && !opts.all) return output(page);
        if (json) all.push(...page.links);
        else for (const link of page.links) console.log(details(link));
        after = page.nextCursor ?? undefined;
      } while (opts.all && after);
      if (json) output({ links: all, nextCursor: null });
      else if (after) console.error(`Next page: --after ${after}`);
    });
}
export function getLinkCommand() {
  return new Command("get")
    .description("Show one link")
    .argument("<slug>")
    .action(async (slug, _, command) => {
      const { admin, json } = context(command);
      const link = await admin.get({ slug });
      if (json) output(link);
      else console.log(details(link));
    });
}
export function updateLinkCommand() {
  return new Command("update")
    .description("Change a link's destination, state or expiration")
    .argument("<slug>")
    .option("--url <url>", "New destination")
    .addOption(new Option("--state <state>").choices(["enabled", "disabled"] as const))
    .addOption(
      new Option("--expires-at <timestamp>", "ISO 8601 timestamp with timezone").conflicts(
        "clearExpiry",
      ),
    )
    .option("--clear-expiry", "Remove expiration")
    .action(async (slug, opts, command) => {
      const expiresAt = opts.clearExpiry ? null : opts.expiresAt;
      if (opts.url === undefined && opts.state === undefined && expiresAt === undefined) {
        throw new CliError("Supply --url, --state, --expires-at or --clear-expiry.");
      }
      const { admin, json } = context(command);
      const link = await admin.update({
        slug,
        patch: {
          destination: opts.url,
          expiresAt,
          enabled: opts.state === undefined ? undefined : opts.state === "enabled",
        },
      });
      if (json) output(link);
      else console.log(details(link));
    });
}
export function toggleLinkCommand(enabled: boolean) {
  return new Command(enabled ? "enable" : "disable")
    .description(enabled ? "Enable redirects" : "Pause redirects")
    .argument("<slug>")
    .action(async (slug, _, command) => {
      const { admin, json } = context(command);
      const link = await admin.update({ slug, patch: { enabled } });
      if (json) output(link);
      else console.log(details(link));
    });
}
export function deleteLinkCommand() {
  return new Command("delete")
    .description("Permanently delete a link")
    .argument("<slug>")
    .option("--yes", "Confirm permanent deletion")
    .action(async (slug, opts, command) => {
      if (!opts.yes) throw new CliError("Use --yes to confirm permanent deletion.");
      const { admin, json } = context(command);
      const result = await admin.delete({ slug });
      if (json) output(result);
      else console.log(`Deleted ${result.slug}`);
    });
}
