import { defineConfig } from "vitest/config";
export default defineConfig({
  // Resolve workspace packages from source even when local build artifacts exist.
  ssr: { noExternal: [/^@repo\//], resolve: { conditions: ["source", "node"] } },
  test: { include: ["tests/*.test.ts"] },
});
