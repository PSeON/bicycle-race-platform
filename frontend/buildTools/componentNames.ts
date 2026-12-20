export type SourceFile = {
  path: string;
  source: string;
};

const componentDeclaration =
  /^(?:export\s+)?(?:default\s+)?(?:(?:async\s+)?function|const|let|class)\s+([A-Z][A-Za-z0-9]*)/gm;

/** Finds components that break the naming rules in docs/4-1-typescript-conventions.md. */
export function findComponentProblems(files: readonly SourceFile[]): string[] {
  const problems: string[] = [];
  const firstPathByName = new Map<string, string>();

  for (const { path, source } of files.filter(isComponentFile)) {
    const expectedName = getFileName(path).replace(/\.tsx$/, "");
    const names = [...source.matchAll(componentDeclaration)].map(
      (match) => match[1] ?? "",
    );

    if (names.length !== 1 || names[0] !== expectedName) {
      const found = names.length === 0 ? "none" : names.join(", ");
      problems.push(
        `${path} must define exactly one component, "${expectedName}". Found: ${found}.`,
      );
    }

    // Some file systems ignore capital letters, so names must differ in more than that.
    const key = expectedName.toLowerCase();
    const firstPath = firstPathByName.get(key);
    if (firstPath === undefined) {
      firstPathByName.set(key, path);
    } else {
      problems.push(
        `The component name "${expectedName}" is used twice: ${firstPath} and ${path}.`,
      );
    }
  }

  return problems;
}

function isComponentFile({ path }: SourceFile): boolean {
  return (
    path.endsWith(".tsx") &&
    !path.endsWith(".test.tsx") &&
    getFileName(path) !== "main.tsx"
  );
}

function getFileName(path: string): string {
  return path.split(/[\\/]/).at(-1) ?? path;
}
