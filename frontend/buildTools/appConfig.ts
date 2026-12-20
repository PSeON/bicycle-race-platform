import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import type { UserConfig } from "vite";
import { uniqueComponentNames } from "./uniqueComponentNames.ts";

/** The Vite settings shared by both applications. Run Vite from the frontend folder. */
export function createAppConfig(
  app: "fan" | "admin",
  base: string,
): UserConfig {
  const frontendFolder = process.cwd();

  return {
    base,
    plugins: [react(), uniqueComponentNames(frontendFolder)],
    build: {
      outDir: resolve(frontendFolder, "dist", app),
      emptyOutDir: true,
      // The content security policy does not allow files embedded as data addresses.
      assetsInlineLimit: 0,
    },
    server: {
      proxy: { "/api": "http://localhost:8000" },
    },
  };
}
