import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

process.chdir(import.meta.dirname + "/..");
const action = process.argv[2];
const file = ".env.local";
const project =
  "shawty-local-" + createHash("sha256").update(process.cwd()).digest("hex").slice(0, 12);

function run(command, args, settings = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...settings });
  if (result.status !== 0) throw new Error(`${command} command failed. Check the output above.`);
}
function checkPrerequisites() {
  const version = readFileSync(".node-version", "utf8").trim();
  if (process.versions.node !== version) throw new Error(`Install Node ${version}.`);
  const result = spawnSync("pnpm", ["--version"], { encoding: "utf8" });
  if (result.stdout?.trim() !== "12.23.0") throw new Error("Install pnpm 12.23.0.");
}
function config() {
  const env = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : undefined;
  const validPort = (value) =>
    /^\d{1,5}$/.test(value) && Number(value) > 0 && Number(value) <= 65_535;
  if (env?.DATABASE_URL !== undefined || process.env.DATABASE_URL !== undefined) {
    throw new Error(
      "Local workflow does not accept DATABASE_URL. Unset it and use the Compose-managed database.",
    );
  }
  if (!env) throw new Error("Run make init first.");
  if (
    !validPort(env.DB_PORT) ||
    !validPort(env.PORT) ||
    Number(env.DB_PORT) === Number(env.PORT) ||
    !/^[a-f0-9]{64}$/.test(env.DB_PASSWORD ?? "") ||
    !/^[A-Za-z0-9_-]{32,128}$/.test(env.SHAWTY_API_KEY ?? "")
  ) {
    throw new Error("Invalid .env.local; check ports, DB_PASSWORD and SHAWTY_API_KEY.");
  }
  return env;
}
function compose(env, ...args) {
  const childEnv = {
    ...process.env,
    DB_PORT: env.DB_PORT,
    DB_PASSWORD: env.DB_PASSWORD,
    DATABASE_SCHEMA: env.DATABASE_SCHEMA ?? "",
  };
  delete childEnv.COMPOSE_PROFILES;
  run("docker", ["compose", "--env-file", file, "-f", "compose.yaml", "-p", project, ...args], {
    env: childEnv,
  });
}

try {
  if (action === "down" && !existsSync(file)) {
    console.log("No initialized local services.");
  } else if (action === "down") {
    compose(config(), "down");
  } else {
    checkPrerequisites();
    if (action === "init" && !existsSync(file)) {
      if (process.env.DATABASE_URL !== undefined)
        throw new Error("Unset DATABASE_URL before initializing local services.");
      const template = readFileSync(".env.local.example", "utf8");
      writeFileSync(
        file,
        template
          .replace("DB_PASSWORD=\n", `DB_PASSWORD=${randomBytes(32).toString("hex")}\n`)
          .replace("SHAWTY_API_KEY=\n", `SHAWTY_API_KEY=${randomBytes(32).toString("hex")}\n`),
        { flag: "wx", mode: 0o600 },
      );
    }
    const env = config();
    run("docker", ["compose", "version"]);
    run("docker", ["info", "--format", "Docker daemon {{.ServerVersion}}"]);
    if (action === "init") run("pnpm", ["install", "--frozen-lockfile"]);
    if (action === "init" || action === "dev" || action === "migrate") {
      compose(env, "up", "-d", "--wait", "--wait-timeout", "45", "db");
    }
    if (action === "init") run("make", ["db-migrate"]);
    else if (action === "migrate")
      compose(env, "run", "--build", "--no-deps", "--rm", "migrations");
    else if (action === "dev") {
      const publicOrigin = `http://127.0.0.1:${Number(env.PORT)}`;
      const child = spawn("pnpm", ["--filter", "@repo/web", "dev"], {
        stdio: "inherit",
        env: {
          ...process.env,
          HOST: "127.0.0.1",
          PORT: String(Number(env.PORT)),
          PUBLIC_ORIGIN: publicOrigin,
          DATABASE_URL: `postgresql://shawty_dev:${env.DB_PASSWORD}@127.0.0.1:${Number(env.DB_PORT)}/shawty_dev`,
          DATABASE_SCHEMA: env.DATABASE_SCHEMA ?? "",
          SHAWTY_API_KEYS: env.SHAWTY_API_KEY,
        },
      });
      for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => child.kill(signal));
      child.once("error", () => {
        console.error("Could not launch the dev server.");
        process.exitCode = 1;
      });
      child.once("exit", (status) => {
        process.exitCode = status ?? 0;
      });
    } else throw new Error("Unknown local command.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
