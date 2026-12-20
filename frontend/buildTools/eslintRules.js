/** Stops files from importing another part of the frontend. */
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
      rules: forbidImportsFrom(["fan", "admin"]),
    },
    {
      // These files use Node.js itself and are not part of the type-checked project.
      files: [
        "**/*.config.{js,ts}",
        "**/buildTools/eslintRules.js",
        "**/buildTools/uniqueComponentNames.ts",
      ],
      extends: [untyped],
      languageOptions: { parserOptions: { project: null } },
      rules: { "@typescript-eslint/switch-exhaustiveness-check": "off" },
    },
  ];
}
