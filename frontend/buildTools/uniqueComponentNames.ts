import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { findComponentProblems } from "./componentNames.ts";

/** Stops the build if a component breaks the naming rules. Reads all three folders, if present. */
export function uniqueComponentNames(frontendFolder: string): Plugin {
  return {
    name: "unique-component-names",
    buildStart() {
      const files = globSync("{fan,admin,shared}/**/*.tsx", {
        cwd: frontendFolder,
        exclude: ["**/node_modules/**"],
      })
        .toSorted()
        .map((path) => ({
          path,
          source: readFileSync(join(frontendFolder, path), "utf8"),
        }));
      const problems = findComponentProblems(files);

      if (problems.length > 0) {
        this.error(problems.join("\n"));
      }
    },
  };
}
