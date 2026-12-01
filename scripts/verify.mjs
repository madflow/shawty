import assert from "node:assert/strict";

try {
  const origin = new URL(process.argv[2] ?? "");
  assert(
    ["https:", "http:"].includes(origin.protocol) &&
      origin.pathname === "/" &&
      !origin.hash &&
      !origin.search &&
      !origin.username &&
      !origin.password,
  );
  for (const [path, status, method] of [
    ["/healthz", 200, "GET"],
    ["/readyz", 200, "GET"],
    ["/", 404, "GET"],
    ["/api/rpc/links/list", 401, "POST"],
  ]) {
    const response = await fetch(new URL(path, origin), {
      method,
      signal: AbortSignal.timeout(8000),
      redirect: "manual",
    });
    assert.equal(response.status, status, `${path}: unexpected HTTP status`);
    await response.body?.cancel();
  }
  console.log("Health, readiness, headless root and API denial verified.");
} catch {
  console.error("Verification failed. Check the origin, TLS, readiness and admin API denial.");
  process.exitCode = 1;
}
