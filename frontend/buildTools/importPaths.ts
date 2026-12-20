import { join } from "node:path";

/**
 * What "~/" and "~shared/" mean in imports. TypeScript needs the same in the "paths" of each
 * application's tsconfig.json.
 */
export function createImportPaths(
  frontendFolder: string,
  app: "fan" | "admin",
): Record<string, string> {
  return {
    "~": join(frontendFolder, app, "src"),
    "~shared": join(frontendFolder, "shared"),
  };
}
