# CSS conventions

These are the styling rules for both applications. For the fan app, the [design system](./3-design-system.md) artifacts are the source of truth for every value. They use plain SCSS files, without CSS Modules or a utility framework. Browser support was checked on MDN in December 2026.

**Status: proposed.**

## Which features may be used

[OPS-6](./2-core-requirements.md#reliability-and-operations) defines the supported browsers. We follow [Baseline](https://web.dev/baseline), which shows when a feature works in all major ones:

| Baseline status  | Rule                                    | Examples                                                               |
| ---------------- | --------------------------------------- | ---------------------------------------------------------------------- |
| Widely available | Use freely                              | Nesting, `@layer`, `@container`, `:has()`, `light-dark()`, `text-wrap` |
| Newly available  | Only if the page still works without it | Popover, `@scope`, anchor positioning                                  |
| Limited          | Do not use                              |                                                                        |

Vite adds browser prefixes where they are needed. Do not write them by hand.

## Files

```text
fan/src/styles/
  global.scss        loads the four files below, imported once by the application
  layers.scss        order of the layers, loaded first
  reset.scss         removes browser differences
  tokens.scss        colours, shadows, spacing, type sizes, motion
  base.scss          plain elements: body, headings, links, focus
  breakpoints.scss   Sass variables for widths, produces no CSS
fan/src/components/
  RankingTable.tsx
  RankingTable.scss
```

Each application has its own `styles` folder, and they share nothing. A component's style file is next to it and has the same name. A layout named after its address, such as `layouts/index.tsx`, has its styles in `layouts/index.scss`; the classes still start with the component's name. The folders are described in [Groups of components](./4-typescript-conventions.md#groups-of-components). Other style files use `camelCase`.

```scss
// layers.scss
@layer reset, tokens, base;
```

Global styles go into these layers. Component styles stay outside them, so they always win over global styles, whatever the selector or loading order.

## Tokens

Every colour, space, type size and stacking level comes from a custom property. Components never contain raw colours.

```scss
@layer tokens {
  :root {
    color-scheme: light;

    // Raw scales
    --neutral-0: #ffffff;
    --neutral-900: #1b1917;
    --cobalt-500: #466fbd;

    // Named tokens, used by components
    --color-text: var(--neutral-900);
    --color-surface: var(--neutral-0);
    --color-focus: var(--cobalt-500);

    --space-1: 4px;
    --space-2: 8px;
    --space-4: 16px;

    --text-small: 13px;
    --leading-small: 20px;
    --text-body: 16px;
    --leading-body: 24px;

    --layer-sticky: 1;
  }
}
```

- **Custom properties use only lowercase letters**, digits and hyphens, because some tools do not accept uppercase ones. One that belongs to a component starts with the component's name in lowercase: `--jerseyicon-color` for `JerseyIcon`.
- **Colours have two levels.** Raw scales are named by appearance (`--neutral-200`, `--red-700`) and appear only in `tokens.scss`. Components use only the named tokens, which are named by purpose: `--color-error`, not `--red-700`.
- **Use the names of the design system** for every token. A new token goes into the design system first.
- **Result status and classification colours** are defined once in each application (UI-5).
- **The dark theme comes later (UI-8).** Because colours exist only here, it will need `light-dark()` values and `color-scheme: light dark` in this file only.
- **Add every new text and background pair to `contrast.test.ts`**, which checks their contrast (ACC-4).

## Class names

| Part                | Format                                   | Example              |
| ------------------- | ---------------------------------------- | -------------------- |
| Root of a component | `PascalCase`, same as the component      | `.FeatureCard`       |
| Child element       | Component name, hyphen, `camelCase` name | `.FeatureCard-title` |
| Modifier            | `m-` and a `camelCase` name              | `.m-noEyebrow`       |

Do not use the BEM separators `__` and `--`.

**Class names in the HTML are exactly those in the source**, also in production. No tool may add a hash to them or shorten them, so a page can be inspected and any class found by searching the code. Hashes in the names of built files, such as `index-B4x9.css`, are fine: they let browsers cache files safely.

Class names are global, so they are safe only because, within an application, [component names are unique](./4-typescript-conventions.md#unique-component-names).

## Structure and nesting

- **Child elements are flat.** Write each as its own top-level selector. Never build one with `&-child`, because the full name could then not be found by searching.
- **Modifiers belong to one element.** Always write them as `&.m-modifier` inside it, never as a global class.
- **Nest only** modifiers, states such as `&:hover` or `&[aria-current]`, and `@media` or `@container` conditions. Put them after the element's own declarations.

```scss
// FeatureCard.scss
@use '../styles/breakpoints' as *;

.FeatureCard {
  container-type: inline-size;
}

.FeatureCard-top {
  display: grid;
  gap: var(--space-2);

  @container (inline-size >= #{$bp-medium}) {
    grid-template-columns: auto 1fr;
  }
}

.FeatureCard-eyebrow {
  font-size: var(--text-small);
}

.FeatureCard-title {
  margin-block-start: var(--space-2);

  &.m-noEyebrow {
    margin-block-start: 0;
  }
}
```

The component imports its style file and uses the names as plain text. A small `classNames` function in `shared` joins them and skips false values:

```tsx
import './FeatureCard.scss';

<h3 className={classNames('FeatureCard-title', !eyebrow && 'm-noEyebrow')}>
```

## Component styles

- **One style file per component**, next to it. It contains only classes that start with the component's name, and their modifiers.
- **Write class names in full**, never built from parts such as `` `FeatureCard-${part}` ``, so searching finds every use.
- **Select by class only.** Do not use ids, or element names outside `base.scss`.
- **Use existing attributes for states that have one**, such as `:disabled` and `aria-current`. Use a modifier for everything else.
- **Never restyle another component's inside.** Give it a modifier or a custom property instead. The loading order of style files is not guaranteed, so such overrides can break in a production build.
- **The root has no outer margin.** The parent sets the distance with `gap`.
- **No `!important`**, except for the reduced motion rule below.
- **Do not share classes between components.** Shared appearance belongs in a component that both use.
- **Delete unused classes** with the code that used them. TypeScript does not notice a misspelled class name, so check new styles in the browser.

## SCSS features

SCSS is used for a few things that CSS cannot do. Otherwise, prefer plain CSS.

- **Load files with `@use`**, never `@import`, which Sass has deprecated.
- **Design tokens stay CSS custom properties**, because they can change in the browser, for example for a dark theme. Sass variables are only for widths in `@media` and `@container` conditions, written as `#{$name}`.
- **Use a mixin only for a repeated group of declarations** that cannot be a component. Mixins live in the `styles` folder of the application.
- **Do not use `@extend`, loops that create classes, or Sass colour functions.** They make the resulting CSS hard to predict.
- Write comments with `//`, so they do not reach the browser.

## Layout and size

- **Start with the narrow layout** and add to it when there is more room. Check at 360 px (UI-1).
- **Use container queries for components** and media queries for the page as a whole. Custom properties do not work inside their conditions, so take the width from `breakpoints.scss`: `$bp-narrow` (448 px), `$bp-medium` (640 px) and `$bp-wide` (960 px), the same values as `--bp-narrow`, `--bp-medium` and `--bp-wide`. The administration app has `$bp-tablet` (840 px) and `$bp-laptop` (1200 px), where the panes of its workspace fold.
- **Use grid for two dimensions and flexbox for one.** Use `gap` for spacing in both.
- **Use logical properties**, such as `margin-inline` and `padding-block`.
- **The fan app uses whole pixels only**, on a 4 px grid, never `rem`, `em` or a unitless line height. Each font size is set together with its line height, such as `--text-small` with `--leading-small`, so no line of text takes a fraction of a pixel. Browser zoom still scales the page. A length that has no token, such as an 18 px icon, is a whole pixel value too. The administration app follows the same rule, with its own denser sizes, such as 14/20 px body text.
- **Shadows** come only from `--shadow-1` to `--shadow-3`. Do not add other levels.
- **Avoid fixed heights on text.** Where full-screen height is needed, use `dvh`, not `vh`.
- **Reserve space** for images and loading content, so the page does not jump (PRF-4).
- **Create stacking levels with `isolation: isolate`** and a token, not with large `z-index` numbers.

## Standings tables

- Align times and gaps to the end and use `tabular-nums`, so digits line up.
- On narrow screens, hide less important columns. Position, rider and gap always stay (UI-1).
- Hidden information must remain reachable, for example on the rider page.
- Do not change the `display` of `table`, `tr` or `td` to grid or block. Screen readers may then stop treating it as a table (ACC-3). Hiding a whole column is fine.

## Accessibility

- Style `:focus-visible` once in `base.scss`. Never remove an outline without a visible replacement.
- Buttons and links outside running text are at least 24 by 24 px, and preferably 44 px high on phones.
- Do not rely on background colour alone. High contrast mode removes it, so jerseys keep their outline, and status and progress labels keep their text and dot.
- Never use CSS to change the visual order of things that can receive focus.
- Keep motion short and only where it explains a change. The one exception is the pulsing dot of "In progress", which shows that a race is live. `base.scss` turns all motion off on request:

```scss
@layer base {
  @media (prefers-reduced-motion: reduce) {
    *,
    ::before,
    ::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
}
```

## Formatting

The formatter in [TypeScript and React conventions](./4-typescript-conventions.md#tools) also covers CSS. No separate CSS linter is proposed: with two small applications, the rules above can be checked in review.
