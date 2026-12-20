import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { uniqueComponentNames } from "../buildTools/uniqueComponentNames.ts";

const frontendFolder = resolve(import.meta.dirname, "..");

export default defineConfig({
  base: "/admin/",
  plugins: [react(), uniqueComponentNames(frontendFolder)],
  resolve: {
    // Files in "shared" use this application's version of these packages, too.
    dedupe: ["react", "react-dom", "react-router"],
  },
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
