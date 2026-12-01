import { openDatabase } from "@repo/database";
import { readConfig } from "./config.js";
import { createHttpServer } from "./http.js";

async function start() {
  const config = readConfig(process.env);
  const db = openDatabase(config.DATABASE_URL, config.DATABASE_SCHEMA);
  const server = createHttpServer({
    publicOrigin: config.PUBLIC_ORIGIN,
    apiKeys: config.SHAWTY_API_KEYS,
    store: db.links,
    ready: db.ready,
  });
  let closing = false;
  function shutdown() {
    if (closing) return;
    closing = true;
    const timeout = setTimeout(() => process.exit(1), 10_000);
    server.close(() => {
      void db
        .close()
        .catch(() => {
          process.exitCode = 1;
        })
        .finally(() => clearTimeout(timeout));
    });
  }
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
  server.on("error", () => {
    console.error("HTTP listener failed. Check HOST, PORT and whether the port is already in use.");
    process.exitCode = 1;
    shutdown();
  });
  server.listen(config.PORT, config.HOST, () =>
    console.log(`Shawty listening at ${config.PUBLIC_ORIGIN}`),
  );
}

try {
  await start();
} catch (error) {
  console.error(
    error instanceof Error && error.message.startsWith("Invalid configuration:")
      ? error.message
      : "The service could not start.",
  );
  process.exitCode = 1;
}
