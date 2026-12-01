import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const result = spawnSync("pnpm", ["cli:build"], { cwd: root, stdio: ["ignore", 2, 2] });
if (result.status !== 0) process.exit(result.status ?? 1);
const local = resolve(root, ".env.local");
const args = process.argv.slice(2);
const env = { ...process.env };
if (
  existsSync(local) &&
  !env.SHAWTY_SERVER &&
  !args.some((arg) => arg === "--server" || arg.startsWith("--server="))
) {
  const localEnv = parseEnv(readFileSync(local, "utf8"));
  env.SHAWTY_API_KEY ??= localEnv.SHAWTY_API_KEY;
  if (/^\d{1,5}$/.test(localEnv.PORT))
    env.SHAWTY_SERVER = `http://127.0.0.1:${Number(localEnv.PORT)}`;
}
const child = spawnSync(process.execPath, [resolve(root, "packages/cli/dist/cli.js"), ...args], {
  stdio: "inherit",
  env,
});
process.exitCode = child.status ?? 1;
