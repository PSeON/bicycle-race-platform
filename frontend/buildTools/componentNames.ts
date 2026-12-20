export type SourceFile = {
  path: string;
  source: string;
};

const componentDeclaration =
  /^(?:export\s+)?(?:default\s+)?(?:(?:async\s+)?function|const|let|class)\s+([A-Z][A-Za-z0-9]*)/gm;

/** Finds components that break the naming rules in docs/4-typescript-conventions.md. */
export function findComponentProblems(files: readonly SourceFile[]): string[] {
  const problems: string[] = [];
  const firstPathByName = new Map<string, string>();

  for (const { path, source } of files.filter(isComponentFile)) {
    const names = [...source.matchAll(componentDeclaration)].map(
      (match) => match[1] ?? "",
    );
    // A page or layout is named after its address, so only its component has a name to check.
    const expectedName = isAddressFile(path)
      ? names[0]
      : getFileName(path).replace(/\.tsx$/, "");

    if (
      names.length !== 1 ||
      expectedName === undefined ||
      names[0] !== expectedName
    ) {
      const found = names.length === 0 ? "none" : names.join(", ");
      const wanted =
        expectedName === undefined
          ? "exactly one component"
          : `exactly one component, "${expectedName}"`;
      problems.push(`${path} must define ${wanted}. Found: ${found}.`);
      if (expectedName === undefined) continue;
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

/** A file in "pages" or "layouts" named after an address, such as "index.tsx" or "[rider].tsx". */
function isAddressFile(path: string): boolean {
  return (
    /(^|[\\/])src[\\/](pages|layouts)[\\/]/.test(path) &&
    /^[a-z[]/.test(getFileName(path))
  );
}

function getFileName(path: string): string {
  return path.split(/[\\/]/).at(-1) ?? path;
}
