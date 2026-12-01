import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { conditions: ["source", "node"] },
  test: { include: ["tests/*.test.ts"] },
});
