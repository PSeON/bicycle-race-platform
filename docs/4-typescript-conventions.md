# TypeScript and React conventions

These are the rules for both frontend applications. Their [structure](./3-architecture.md#frontend-applications) and [live updates](./3-architecture.md#reading-data-and-live-updates) are described in Architecture, and styling in [CSS conventions](./4-css-conventions.md). Checked against current tool documentation in December 2026.

## Tools

| Job           | Tool                          | Rule                                                                                                      |
| ------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------- |
| Packages      | npm                           | `fan` and `admin` each have their own `package.json` and lock file. Images install with `npm ci` (OPS-4)  |
| Type checking | TypeScript 6                  | `tsc --noEmit` runs before every build, because Vite does not check types                                 |
| Linting       | ESLint with typescript-eslint | Strict type-aware rules and the React rules. It also stops imports between `fan` and `admin`. No warnings |
| Formatting    | Prettier                      | Shared settings in `frontend/package.json`, also for SCSS, JSON and HTML                                  |
| Tests         | Vitest                        |                                                                                                           |

**Why not newer tools.** TypeScript 7 is much faster, but typescript-eslint did not support it when we last checked. Version 6 has the same strict defaults, so moving later should be easy. Oxlint and Oxfmt were tried first and crash on the developer's computer, probably because its processor lacks AVX2 instructions.

**No accessibility linting yet.** `eslint-plugin-jsx-a11y` does not support ESLint 10. Until it does, accessibility is checked only [in the browser](./2-core-requirements.md#how-to-check-them).

**API types need a separate setup.** `openapi-typescript` 7.13 accepts only TypeScript 5, so it cannot share an installation with TypeScript 6. It has its own small package, `tools/apiTypes`, with its own lock file. Its output, `frontend/shared/apiTypes.d.ts`, is committed and never edited by hand, so normal builds do not need the generator. After changing the API, run `scripts/api-types.sh`. An API test fails until this is done.

## Packages

- **`fan` and `admin` are complete on their own.** Each lists every package it uses, including the tools for checks. Update both together, unless there is a reason not to.
- **`shared` and `buildTools` are source code without packages.** Each application compiles and tests them with its own versions.
- **Settings used by both** are in `frontend/tsconfig.base.json`, `frontend/package.json` (Prettier) and `frontend/buildTools/eslintRules.js`. This `package.json` lists no packages, so nothing is installed from it.
- **Checks run in the development containers**, so everyone uses the same versions. The commands are in the [README](../README.md#develop).

## Install scripts are disabled

Packages can run their own code while being installed, with full access to the machine. This is a common way to spread malware, so it is switched off in the `.npmrc` of every package, which is committed:

```ini
ignore-scripts=true
```

- **Set it in the project**, not only on one computer. npm 12 blocks these scripts of dependencies by default, but older versions, including npm 11, run them.
- **Every folder with its own `package.json` and lock file needs this file**, as `fan`, `admin` and `tools/apiTypes` do. npm does not read it from a parent folder.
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
- **No `enum` or `namespace`.** Use unions of text values: `'provisional' | 'official'`.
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
| Page or layout named after its address       | The address     | `riders/[rider].tsx`        |
| Other files                                  | `camelCase`     | `formatGap.ts`              |
| Types, including type parameters             | `PascalCase`    | `StandingsRow`, `SaveState` |
| Functions and variables, including constants | `camelCase`     | `formatGap`, `pollInterval` |
| Hooks                                        | `use` + purpose | `useRaceVersion`            |
| Event properties                             | `on` + event    | `onConfirm`                 |

- **Types use `PascalCase`, functions and variables use `camelCase`.** The only exception is a component: it is a function, but React requires a capital letter. Constants are not written in `UPPER_CASE`, and types have no prefix such as `IRace` or `TRace`.
- Properties use `camelCase` too, which matches the JSON of our API. Names in the generated API types stay as generated.
- Folders use `camelCase`, except the address parameters in `pages` and `layouts`, such as `[race]`. Style files are covered in [CSS conventions](./4-css-conventions.md#files). Names required by a tool, such as `vite.config.ts`, stay as they are.
- **Imports use absolute paths.** `~/` is the `src` folder of the application, and `~shared/` is `shared`, such as `import { RaceCard } from '~/components/RaceCard'`. Only a component's own style file is imported as `'./RaceCard.scss'`. ESLint reports other relative imports.
- **Code in `shared` uses only `~shared/`**, because `~/` means a different folder in each application. Build and configuration files keep relative paths, because Node.js runs them directly.
- Use named exports. Import directly from the file, without `index.ts` files that only re-export. The `index.tsx` files of [pages and layouts](#pages-and-layouts-follow-nextjs) are pages, not re-exports.
- `fan` and `admin` may import from `shared`, never from each other. `shared` imports from neither.
- **`shared` holds only logic**: API types, formatting of times and dates, and small functions such as `classNames`. Components, styles and texts belong to one application, even if the other has similar ones. The build stops if `shared` contains a component or style file.
- Keep a component, its styles, its tests and its small helpers next to each other, without a folder of their own.
- Use the words of the [glossary](./2-domain-modelling.md#glossary).

## Groups of components

Each application keeps its code in `src`. Only `index.html`, files that are served unchanged (`public`) and the configuration are outside it. Components are sorted into five folders:

| Folder       | Contains                                                               | May import from             | Examples                   |
| ------------ | ---------------------------------------------------------------------- | --------------------------- | -------------------------- |
| `atoms`      | One small element, such as a label, icon or button                     | Atoms                       | `StartNumber`, `MoreLink`  |
| `components` | A building block made of atoms, such as a card, table or panel         | Atoms, components           | `RaceCard`, `RankingTable` |
| `sections`   | A part of a page with its full width, which arranges its own panels    | Atoms, components           | `PageBand`, `RaceOverview` |
| `layouts`    | The frame around the pages below an address, such as header and footer | Atoms, components, sections | `PageLayout`               |
| `pages`      | What an address opens. Reads the loaded data and stacks sections       | All of them                 | `RacePage`, `StagePage`    |

- **Imports go only in this direction.** ESLint reports anything else, so a group keeps its meaning.
- **When in doubt, the imports decide.** An atom that needs a component is not an atom.
- **A page has no styles of its own.** Its sections follow each other from top to bottom, and place panels side by side inside when there is room. Only layouts and the loading page have styles.
- **No folder per component.** Files in a group stand next to each other, such as `RankingTable.tsx`, `RankingTable.scss` and `rankingRows.ts`. Only `pages` and `layouts` have folders inside, described below.
- Code that is not a component stays directly in `src`, such as `routes.ts`, unless only one group uses it.

### Pages and layouts follow Next.js

`pages` and `layouts` are organised like the `pages` folder of the [Next.js Pages Router](https://nextjs.org/docs/pages/building-your-application/routing), so the structure of the site can be read from the file tree:

- **A file is named after its address.** A folder is a part of the address, and a parameter is written in square brackets: `riders/[rider].tsx` is `/races/:race/riders/:rider`.
- **An address with addresses below it is the `index.tsx` of its folder**, so a page and the pages below it share one folder: `races/[race]/index.tsx` is `/races/:race`. `pages/index.tsx` is `/`.
- **A layout is named after the address it surrounds**, together with every address below it. `layouts/index.tsx` surrounds every page, and a layout for all pages of a race would be `layouts/races/[race]/index.tsx`. Its styles have the same name, such as `layouts/index.scss`.
- **Files that are not an address keep the name of their component**, such as `LoadingPage.tsx`, `NotFoundPage.tsx`, `ProblemPage.tsx` and `RouteProblem.tsx`. A name that starts with a capital letter is therefore never an address.

```text
pages/
  index.tsx                          /
  races/[race]/
    index.tsx                        /races/:race
    riders/[rider].tsx               /races/:race/riders/:rider
    teams/[team].tsx                 /races/:race/teams/:team
    stages/[stage]/
      index.tsx                      /races/:race/stages/:stage
      standings/[kind].tsx           /races/:race/stages/:stage/standings/:kind
  LoadingPage.tsx, NotFoundPage.tsx, ProblemPage.tsx, RouteProblem.tsx
layouts/
  index.tsx, index.scss              around every address
```

- **The component inside keeps its own name**, such as `export function RiderPage`, and it must still be [unique](#unique-component-names). Import it by its path: `import { RiderPage } from '~/pages/races/[race]/riders/[rider]'`.
- **These `index.tsx` files are pages, not files that re-export**, so the rule against such files does not apply to them.
- **Only the files follow Next.js, not its routing.** `routes.ts` is still the list of routes. It gives each address its page, layout and the API address of its loader. Moving a file does not change an address, so a new page needs both its file and an entry in `routes.ts`.
- **In a terminal, quote paths with brackets**, such as `"pages/races/[race]/index.tsx"`, because shells treat brackets as patterns.

## Unique component names

**Every React component has a unique name within its application, whatever folder it is in.** A name then leads to exactly one file, one set of [class names](./4-css-conventions.md#class-names) and one entry in React's developer tools.

- Each `.tsx` file defines one component, with the same name as the file. Small helper components get their own file too. Pages and layouts named after [their address](#pages-and-layouts-follow-nextjs) are the exception: they still define one component, but its name is not the name of the file.
- If two components need the same name, add what makes them different: `StageHeader` and `RaceHeader`, not two `Header`.
- `fan` and `admin` may use the same name, because they never appear on one page.
- Names that differ only in capital letters count as the same, because some file systems do not tell them apart.

**The build enforces this.** A small Vite plugin of our own, with no extra dependency, runs at the start of each build and in the development server. The build stops if:

- two components of the application have the same name, with both file paths in the message;
- a file defines a component with a different name than its own, or more than one. A page or layout named after its address only needs to define exactly one component.

Test files and the entry file `main.tsx`, which defines no component, are not checked.

## Components

- Write functions with typed properties. Do not use `React.FC`, `forwardRef` or classes. In React 19, `ref` is an ordinary property.
- Keep rendering pure: no changes to outside values, and no reading of the clock or browser storage.
- Split a component when it has two separate reasons to change, not because it reached a certain length.
- Pass content as `children` instead of adding many yes/no properties.
- Use stable keys, such as the start number. Never use the array index for rows that can move.
- Set page titles with React's own `<title>` element. In the fan app, use `PageTitle` and `PageDescription`, with the texts of descriptions in `pageDescriptions.ts`.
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
- **Expect a file to be missing after a deployment.** Vite reports this with the `vite:preloadError` event. The fan app then reloads the page, at most once. The administration app asks first, so entered results are not lost.
- Wait for every promise, or mark it with `void` when the result really does not matter.

## Dates, times and gaps

- Only `shared` formats them. Components never build such text themselves.
- Use `Intl.DateTimeFormat` for dates and start times. Race times and gaps have their own function, because "0:42" is a cycling format, not a language setting.
- Keep calendar days as text (`'2026-07-04'`) until they are formatted in UTC. `new Date('2026-07-04')` shown in local time can display the previous day.
- Do not use `Temporal` yet. It reached all major browsers only in December 2026, so the [supported versions](./2-core-requirements.md#reliability-and-operations) do not all have it.

## Accessibility and safety

Requirements are listed in [Core design requirements](./2-core-requirements.md#accessibility). In code this means:

- Use `<button>` for actions, `<Link>` for navigation, `<table>` for standings and `<dialog>` for confirmations, before any ARIA attribute.
- Connect each error to its field with `aria-describedby` and `aria-invalid`. After a failed save, move the focus to the first error.
- Never use `dangerouslySetInnerHTML`.
- Avoid the `style` property. The content security policy would block such styles in pre-rendered pages.

## Tests

What to test is listed in [Architecture](./3-architecture.md#testing).

- Keep logic in plain functions and reducers, and test those directly. No simulated browser is installed, and none is needed for this.
- Check complete screens in Chrome.
- Do not use snapshot tests. They are easy to approve without reading.
