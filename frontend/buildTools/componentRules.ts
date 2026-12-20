import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { findComponentProblems } from "./componentNames.ts";

/**
 * Stops the build if a component of the application breaks the naming rules, or if "shared"
 * contains anything that has a look.
 */
export function componentRules(
  frontendFolder: string,
  app: "fan" | "admin",
): Plugin {
  return {
    name: "component-rules",
    buildStart() {
      const components = globSync(`${app}/src/**/*.tsx`, {
        cwd: frontendFolder,
      })
        .toSorted()
        .map((path) => ({
          path,
          source: readFileSync(join(frontendFolder, path), "utf8"),
        }));
      const sharedLooks = globSync("shared/**/*.{tsx,scss,css}", {
        cwd: frontendFolder,
      }).toSorted();
      const problems = [
        ...findComponentProblems(components),
        ...sharedLooks.map(
          (path) =>
            `${path} must move into an application. "shared" has no components or styles.`,
        ),
      ];

      if (problems.length > 0) {
        this.error(problems.join("\n"));
      }
    },
  };
}
