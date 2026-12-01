import { readFileSync } from "node:fs";
import { Command, Option } from "@commander-js/extra-typings";
import {
  createLinkCommand,
  deleteLinkCommand,
  getLinkCommand,
  listLinksCommand,
  toggleLinkCommand,
  updateLinkCommand,
} from "./commands/links.js";

export function createProgram() {
  const manifest = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  ) as { version: string };
  return new Command("shawty")
    .version(manifest.version)
    .description("Administer a Shawty short-link service")
    .showHelpAfterError()
    .showSuggestionAfterError()
    .addOption(
      new Option("--server <origin>", "Service origin")
        .env("SHAWTY_SERVER")
        .default("http://127.0.0.1:8787"),
    )
    .option("--json", "Write machine-readable JSON to stdout")
    .addCommand(createLinkCommand())
    .addCommand(listLinksCommand())
    .addCommand(getLinkCommand())
    .addCommand(updateLinkCommand())
    .addCommand(toggleLinkCommand(true))
    .addCommand(toggleLinkCommand(false))
    .addCommand(deleteLinkCommand());
}
