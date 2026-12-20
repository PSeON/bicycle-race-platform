import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["{fan,admin,shared,buildTools}/**/*.test.{ts,tsx}"],
  },
});
