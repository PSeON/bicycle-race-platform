import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { componentRules } from "../buildTools/componentRules.ts";
import { createImportPaths } from "../buildTools/importPaths.ts";

const frontendFolder = resolve(import.meta.dirname, "..");

export default defineConfig({
  plugins: [react(), componentRules(frontendFolder, "fan")],
  resolve: { alias: createImportPaths(frontendFolder, "fan") },
  build: {
    // The content security policy does not allow files embedded as data addresses.
    assetsInlineLimit: 0,
  },
  // Runs in Docker behind the gateway, which expects every application on port 80.
  server: {
    host: true,
    port: 80,
    strictPort: true,
    fs: { allow: [frontendFolder] },
  },
});
