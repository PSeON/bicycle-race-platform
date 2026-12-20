/** Groups of components. Each may import only from those before it. */
const groups = ["atoms", "components", "sections", "layouts", "pages"];

/** Only a component's own styles are next to it. Everything else has an absolute path. */
const relativeImports = {
  regex: "^\\.\\.?/(?!.*\\.scss)",
  message: 'Start the path with "~/" or "~shared/".',
};

/** "~/" is the application that is being built, which shared code must not depend on. */
const applicationImports = {
  regex: "^~/",
  message: 'Shared code can only use "~shared/".',
};

/** Stops files from importing another part of the frontend. */
function forbidImportsFrom(folders, otherPatterns = []) {
  return {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          relativeImports,
          ...otherPatterns,
          ...folders.map((folder) => ({
            group: [`**/${folder}/**`],
            message: `This folder must not import from "${folder}".`,
          })),
        ],
      },
    ],
  };
}

/**
 * For the groups of one application. ESLint uses only the last matching rule, so each one
 * repeats that the other application is forbidden.
 */
function createGroupRules(folder, otherApp) {
  return groups.map((group, index) => ({
    files: [`**/${folder}/src/${group}/**`],
    rules: forbidImportsFrom([
      otherApp,
      // Pages combine sections, so a section must not use another one either.
      ...groups.slice(group === "sections" ? index : index + 1),
    ]),
  }));
}

/** The ESLint rules that both applications add to the recommended ones. */
export function createRules({ appFolder, otherApp, untyped }) {
  return [
    { ignores: ["**/dist/", "**/apiTypes.d.ts"] },
    {
      languageOptions: {
        parserOptions: {
          project: "./tsconfig.json",
          tsconfigRootDir: appFolder,
        },
      },
      linterOptions: { reportUnusedDisableDirectives: "error" },
      rules: {
        "@typescript-eslint/consistent-type-definitions": ["error", "type"],
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/switch-exhaustiveness-check": "error",
        ...forbidImportsFrom([otherApp]),
      },
    },
    {
      files: ["**/shared/**"],
      rules: forbidImportsFrom(["fan", "admin"], [applicationImports]),
    },
    ...createGroupRules("fan", "admin"),
    ...createGroupRules("admin", "fan"),
    {
      // Node.js runs these files directly and does not know the short paths.
      files: ["**/*.config.{js,ts}", "**/buildTools/**"],
      rules: { "no-restricted-imports": "off" },
    },
    {
      // These files use Node.js itself and are not part of the type-checked project.
      files: [
        "**/*.config.{js,ts}",
        "**/buildTools/eslintRules.js",
        "**/buildTools/importPaths.ts",
        "**/buildTools/componentRules.ts",
      ],
      extends: [untyped],
      languageOptions: { parserOptions: { project: null } },
      rules: { "@typescript-eslint/switch-exhaustiveness-check": "off" },
    },
  ];
}
