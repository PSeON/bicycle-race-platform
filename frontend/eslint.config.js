import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/** Stops a folder from importing another one, so the two applications stay separate. */
function forbidImportsFrom(folders) {
  return {
    "no-restricted-imports": [
      "error",
      {
        patterns: folders.map((folder) => ({
          group: [`**/${folder}/**`],
          message: `This folder must not import from "${folder}".`,
        })),
      },
    ],
  };
}

export default defineConfig(
  globalIgnores(["dist", "shared/apiTypes.d.ts"]),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  reactHooks.configs.flat.recommended,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
    },
  },
  { files: ["fan/**"], rules: forbidImportsFrom(["admin"]) },
  { files: ["admin/**"], rules: forbidImportsFrom(["fan"]) },
  { files: ["shared/**"], rules: forbidImportsFrom(["fan", "admin"]) },
  {
    // These files use Node.js itself and are not part of the type-checked project.
    files: [
      "eslint.config.js",
      "vitest.config.ts",
      "*/vite.config.ts",
      "buildTools/appConfig.ts",
      "buildTools/uniqueComponentNames.ts",
    ],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: {
      parserOptions: { projectService: false },
      globals: { process: "readonly" },
    },
    rules: { "@typescript-eslint/switch-exhaustiveness-check": "off" },
  },
);
