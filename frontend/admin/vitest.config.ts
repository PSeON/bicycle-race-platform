import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import { createImportPaths } from "../buildTools/importPaths.ts";

const frontendFolder = resolve(import.meta.dirname, "..");

export default defineConfig({
  root: frontendFolder,
  resolve: { alias: createImportPaths(frontendFolder, "admin") },
  cacheDir: "/tmp/vitest",
  test: {
    environment: "node",
    // Checks run in containers that are deleted afterwards, so a cache is useless.
    fsModuleCache: false,
    include: ["{admin,shared,buildTools}/**/*.test.{ts,tsx}"],
  },
});
