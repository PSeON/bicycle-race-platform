import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { uniqueComponentNames } from "../buildTools/uniqueComponentNames.ts";

const frontendFolder = resolve(import.meta.dirname, "..");

// During development, everything else comes from the app started with "docker compose up".
const appUrl = process.env.APP_URL ?? "http://localhost:8080";
const apiUrl = process.env.API_URL ?? appUrl;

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
  server: {
    port: 5174,
    strictPort: true,
    fs: { allow: [frontendFolder] },
    // The last rule covers links to the public pages.
    proxy: { "/api": apiUrl, "^/(?!admin)": appUrl },
  },
});
