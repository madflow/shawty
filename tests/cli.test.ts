import { afterEach, expect, it, vi } from "vitest";
import { createProgram } from "../packages/cli/src/program.js";

function prepare() {
  let stdout = "";
  let stderr = "";
  const program = createProgram();
  for (const command of [program, ...program.commands]) {
    command.exitOverride().configureOutput({
      writeOut: (chunk) => {
        stdout += chunk;
      },
      writeErr: (chunk) => {
        stderr += chunk;
      },
    });
  }
  const parse = (args: string[]) => program.parseAsync(args, { from: "user" });
  return { parse, output: () => ({ stdout, stderr }) };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("can show help and version without credentials", async () => {
  vi.stubEnv("SHAWTY_API_KEY", undefined);
  const help = prepare();
  await expect(help.parse(["--help"])).rejects.toMatchObject({ exitCode: 0 });
  expect(help.output().stdout).toContain("Usage: shawty");
  const version = prepare();
  await expect(version.parse(["--version"])).rejects.toMatchObject({ exitCode: 0 });
  expect(version.output().stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
});

it.each([
  ["create"],
  ["list", "--limit", "101"],
  ["list", "--state", "unknown"],
  ["get", "demo", "--unknown"],
  ["update", "demo", "--clear-expiry", "--expires-at", "2000-01-01T00:00:00Z"],
])("rejects malformed command before contacting the service: %j", async (...args) => {
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  await expect(prepare().parse(args)).rejects.toMatchObject({ exitCode: 1 });
  expect(send).not.toHaveBeenCalled();
});

it("requires explicit deletion confirmation and blocks plaintext remote admin traffic", async () => {
  vi.stubEnv("SHAWTY_API_KEY", "a".repeat(64));
  await expect(prepare().parse(["delete", "demo"])).rejects.toThrow("Use --yes");
  await expect(prepare().parse(["--server", "http://example.org", "list"])).rejects.toThrow(
    "HTTPS origin",
  );
});

it("uses the --server override and passes the key as a header", async () => {
  vi.stubEnv("SHAWTY_SERVER", "https://unused.example.org");
  vi.stubEnv("SHAWTY_API_KEY", "a".repeat(64));
  const send = vi.fn(
    async (_request: Request) =>
      new Response(JSON.stringify({ json: { links: [], nextCursor: null } }), {
        headers: { "content-type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", send);
  await prepare().parse(["--server", "https://override.example.org", "list"]);
  const [[request]] = send.mock.calls;
  expect(request.url).toBe("https://override.example.org/api/rpc/links/list");
  expect(request.headers.get("authorization")).toBe("Bearer " + "a".repeat(64));
});
