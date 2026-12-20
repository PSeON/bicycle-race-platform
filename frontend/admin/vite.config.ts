import { defineConfig } from "vite";
import { createAppConfig } from "../buildTools/appConfig.ts";

export default defineConfig(createAppConfig("admin", "/admin/"));
