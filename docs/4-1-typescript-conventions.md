# TypeScript and React conventions

These are the rules for both frontend applications. Their structure and live updates are described in [Technical design](./3-tech-design.md#frontend-applications), and styling in [CSS conventions](./4-1-css-conventions.md). Checked against current tool documentation in December 2026.

**Status: proposed.** The tools are [approved](./3-tech-design.md#approved-dependencies).

## Tools

| Job           | Tool                          | Rule                                                                                                      |
| ------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| Packages      | npm                           | `fan` and `admin` each have their own `package.json` and lock file. Images install with `npm ci` (OPS-4)  |
| Type checking | TypeScript 6                  | `tsc --noEmit` runs before every build, because Vite does not check types                                 |
| Linting       | ESLint with typescript-eslint | Strict type-aware rules and the React rules. It also stops imports between `fan` and `admin`. No warnings |
| Formatting    | Prettier                      | Default settings, also for SCSS, JSON and HTML                                                            |
| Tests         | Vitest                        |                                                                                                           |

**Why not newer tools.** TypeScript 7 is much faster, but typescript-eslint did not support it when we last checked. Version 6 has the same strict defaults, so moving later should be easy. Oxlint and Oxfmt were tried first and crash on the developer's computer, probably because its processor lacks AVX2 instructions.

**No accessibility linting yet.** `eslint-plugin-jsx-a11y` does not support ESLint 10. Until it does, accessibility is checked only [in the browser](./2-core-requirements.md#how-to-check-them).

**API types need a separate setup.** `openapi-typescript` 7.13 accepts only TypeScript 5, so it cannot share an installation with TypeScript 6. It has its own small package, `tools/apiTypes`, with its own lock file. Its output is committed and never edited by hand, so normal builds do not need the generator. A check generates the file again and fails if it differs.

## Packages

| Folder                           | Contains                                                            |
| -------------------------------- | ------------------------------------------------------------------- |
| `frontend/fan`, `frontend/admin` | Everything needed to build and run that application                 |
| `frontend`                       | Tools that check all the code: ESLint, Prettier, Vitest, TypeScript |
| `frontend/shared`                | Source code only, without packages of its own                       |

- **An application lists every package it uses.** One installed only in `frontend` works on a developer's computer, but breaks the image build.
- **`shared` is compiled with the packages of the application that uses it.** Each application can therefore upgrade alone, as long as `shared` works with both versions.
- **Keep the versions equal unless there is a reason not to**, and update `frontend` together with the applications.

## Install scripts are disabled

Packages can run their own code while being installed, with full access to the machine. This is a common way to spread malware, so it is switched off in the `.npmrc` of every package, which is committed:

```ini
ignore-scripts=true
```

- **Set it in the project**, not only on one computer. npm 12 blocks these scripts of dependencies by default, but older versions, including npm 11, run them.
- **Every folder with its own `package.json` and lock file needs this file**, as `frontend`, `fan`, `admin` and `tools/apiTypes` do. npm does not read it from a parent folder.
- **Docker images copy `.npmrc` before running `npm ci`.** Otherwise the setting has no effect there.
- **Do not use `pre` and `post` scripts** in our own `package.json`, such as `prebuild`. This setting skips them without a warning. Call each step directly: `"build": "tsc --noEmit && vite build"`.
- **If a package does not work without its install script**, look for another one. An exception needs the developer's approval.

This does not make a package safe to use: its code still runs during builds and in the browser. New packages therefore still need approval.

## Compiler settings

TypeScript 6 is already strict by default. These settings are added:

```json
{
  "compilerOptions": {
    "noEmit": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "lib": ["es2024", "dom", "dom.iterable"],
    "types": ["vite/client"],
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "skipLibCheck": true
  }
}
```

The few build files that use Node.js itself are not type-checked, because that would need another package of type definitions. Keep them thin, and put their logic in checked files.

## Types

- **No `any`.** Use `unknown` and narrow it. Avoid `as` and `!`, which silence the compiler instead of proving something. `as const` and `satisfies` are fine.
- **Never write API types by hand.** Derive them from the generated file.
- **No `enum` or `namespace`.** Use unions of text values: `"provisional" | "official"`.
- **Model states as a union**, so impossible combinations cannot be written:

```ts
type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "conflict"; currentVersion: number }
  | { status: "invalid"; fields: FieldError[] };
```

- **Handle every case.** A `switch` over a union ends with a `never` check, so a new case fails to compile.
- **Let TypeScript infer** local variables. Write return types on exported functions, except components.
- **Use `type`**, not `interface`. Mark shared data as `readonly`.

## Modules and names

| Item                                         | Style           | Example                     |
| -------------------------------------------- | --------------- | --------------------------- |
| Component and its `.tsx` file                | `PascalCase`    | `StandingsTable.tsx`        |
| Other files                                  | `camelCase`     | `formatGap.ts`              |
| Types, including type parameters             | `PascalCase`    | `StandingsRow`, `SaveState` |
| Functions and variables, including constants | `camelCase`     | `formatGap`, `pollInterval` |
| Hooks                                        | `use` + purpose | `useRaceVersion`            |
| Event properties                             | `on` + event    | `onConfirm`                 |

- **Types use `PascalCase`, functions and variables use `camelCase`.** The only exception is a component: it is a function, but React requires a capital letter. Constants are not written in `UPPER_CASE`, and types have no prefix such as `IRace` or `TRace`.
- Properties use `camelCase` too, which matches the JSON of our API. Names in the generated API types stay as generated.
- Folders follow the same rule as files: `StandingsTable/` for a component, `camelCase` for the rest. Style files are covered in [CSS conventions](./4-1-css-conventions.md#files). Names required by a tool, such as `vite.config.ts`, stay as they are.
- Use named exports. Import directly from the file, without `index.ts` files that only re-export.
- `fan` and `admin` may import from `shared`, never from each other. `shared` imports from neither.
- Keep a component, its styles and its tests in one folder.
- Use the words of the [glossary](./2-3-domain-modelling.md#glossary).

## Unique component names

**Every React component has a unique name across `fan`, `admin` and `shared`, whatever folder it is in.** A name then leads to exactly one file, one set of [class names](./4-1-css-conventions.md#class-names) and one entry in React's developer tools.

- Each `.tsx` file defines one component, with the same name as the file. Small helper components get their own file too.
- If two components need the same name, add what makes them different: `FanStageHeader` and `AdminStageHeader`, not two `StageHeader`.
- Names that differ only in capital letters count as the same, because some file systems do not tell them apart.

**The build enforces this.** A small Vite plugin of our own, with no extra dependency, runs at the start of each build and in the development server. `npm run build` on a developer's computer always reads all three folders, even when only one application is built. A Docker image, also for development, contains only its own application and `shared`, so a name used in both `fan` and `admin` is found by `tools/check.py`, not by the image build. The build stops if:

- two components have the same name, with both file paths in the message;
- a file defines a component with a different name than its own, or more than one.

Test files and the entry file `main.tsx`, which defines no component, are not checked.

## Components

- Write functions with typed properties. Do not use `React.FC`, `forwardRef` or classes. In React 19, `ref` is an ordinary property.
- Keep rendering pure: no changes to outside values, and no reading of the clock or browser storage.
- Split a component when it has two separate reasons to change, not because it reached a certain length.
- Pass content as `children` instead of adding many yes/no properties.
- Use stable keys, such as the start number. Never use the array index for rows that can move.
- Set page titles with React's own `<title>` element.
- Wrap both applications in `StrictMode`.

## State and effects

- **Store as little as possible.** Calculate everything else while rendering, such as the number of riders without an outcome.
- **Put shareable choices in the address**, such as the selected stage or classification.
- **Keep state close to where it is used.** Use context only for values needed almost everywhere, such as the signed-in user. No state library is needed.
- **Effects only connect to something outside React**, such as a timer or page visibility, and always clean up. Do not use them to load data, calculate values or react to a click.
- **Use `useReducer` for the result entry form.** Its logic is then a plain function that can be tested without a browser.
- **Do not add `useMemo`, `useCallback` or `memo` without a measurement.** React Compiler could do this automatically, but it needs extra packages, and our pages are small. Code that follows React's rules can adopt it later unchanged.

## Data

- Import from `react-router`, and `RouterProvider` from `react-router/dom`. The `react-router-dom` package no longer exists in version 8.
- **Load data in route loaders** and save it in route actions. Components do not call `fetch`.
- **One small API client** adds the address, sends JSON and turns errors into typed values. Pass the loader's `signal` to it, so leaving a page cancels its requests.
- **Expected errors are returned**, such as invalid fields or a version conflict. The form shows them and keeps the input. Unexpected errors are thrown and shown by the route's error page.
- **Polling calls `revalidate()`** from `useRevalidator`, which loads data again without resetting the page.
- **Load routes lazily**, so a page downloads only its own code.
- Wait for every promise, or mark it with `void` when the result really does not matter.

## Dates, times and gaps

- Only `shared` formats them. Components never build such text themselves.
- Use `Intl.DateTimeFormat` for dates and start times. Race times and gaps have their own function, because "0:42" is a cycling format, not a language setting.
- Keep calendar days as text (`"2026-07-04"`) until they are formatted in UTC. `new Date("2026-07-04")` shown in local time can display the previous day.
- Do not use `Temporal` yet. It reached all major browsers only in December 2026, so the [supported versions](./2-core-requirements.md#reliability-and-operations) do not all have it.

## Accessibility and safety

Requirements are listed in [Core design requirements](./2-core-requirements.md#accessibility). In code this means:

- Use `<button>` for actions, `<Link>` for navigation, `<table>` for standings and `<dialog>` for confirmations, before any ARIA attribute.
- Connect each error to its field with `aria-describedby` and `aria-invalid`. After a failed save, move the focus to the first error.
- Never use `dangerouslySetInnerHTML`.
- Avoid the `style` property. The content security policy would block such styles in pre-rendered pages.

## Tests

What to test is listed in [Technical design](./3-tech-design.md#testing).

- Keep logic in plain functions and reducers, and test those directly. No simulated browser is installed, and none is needed for this.
- Check complete screens in Chrome.
- Do not use snapshot tests. They are easy to approve without reading.
