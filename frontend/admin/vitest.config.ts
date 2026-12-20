import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: resolve(import.meta.dirname, ".."),
  cacheDir: "/tmp/vitest",
  test: {
    environment: "node",
    // Checks run in containers that are deleted afterwards, so a cache is useless.
    fsModuleCache: false,
    include: ["{admin,shared,buildTools}/**/*.test.{ts,tsx}"],
  },
});
