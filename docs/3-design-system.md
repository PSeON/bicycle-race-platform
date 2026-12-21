# Design system

This document describes how the fan app and the administration app look and why. The rules for writing styles are in [CSS conventions](./4-css-conventions.md).

The design systems and the artboards of the fan pages are Claude artifacts, and they are the source of truth for the look of each app. When the code and the artifacts disagree, the artifacts win. The administration app has no artboards: its screens are put together in code from the components of its design system.

| Link                                              | Description                  |
| ------------------------------------------------- | ---------------------------- |
| https://claude.ai/artifact/7hoiy23fErYzVVF4TjSdRh | Design system                |
| https://claude.ai/artifact/FybXfGRM9C1mxuMsqHXVLe | Fan website artboards        |
| https://claude.ai/artifact/7d7mgUDDNKz9q61UNguKuC | Administration design system |

Each design system uses its app's own class names, so its `tokens.css` and `components/bundle.css` match the app's `src/styles/tokens.scss` and the `.scss` file of each component. The bundle writes the app's media queries as container queries on the page, so an artboard of any width behaves like a browser window of that width.

## See it

Start the fan app with `scripts/dev-fan.sh` and open http://localhost:8081/design. It shows every colour, text style, label and icon, and links to sample versions of all pages and states.

- **The sample pages are the app's real pages** with fixed sample data, so there is no separate mockup that could become outdated.
- **They exist only in development.** A build leaves them out.
- **Screenshots** of any address at phone and desktop size, with a report of browser errors and content that is too wide: `node tools/screenshots/takeScreenshots.mjs <output folder> <address>`. This needs Chrome, and `npm ci --ignore-scripts` in `tools/screenshots` once.

## Principles

1. **The answer first.** Each page starts with what a fan came for, such as who leads and by how much.
2. **The look of the race.** The decoration comes from cycling: a dark road band, pinned start numbers and leaders' jerseys. Everything else stays quiet: white panels, hairlines and one accent colour.
3. **Designed for a phone**, then given more room on larger screens.
4. **Colour always has a partner.** A word, shape or icon says the same thing (ACC-1).
5. **Pixel-aligned.** Every length is a whole number of pixels on a 4 px grid, and every text style is a fixed pair of font size and line height in pixels. Browser zoom scales everything; a larger default font size in the browser's settings does not.

## Elements

| Element       | Appearance                                                                                             | Where                           |
| ------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Page band     | Dark, like a road, below a dark site header                                                            | Top of every page               |
| Panel         | White with large rounded corners and a soft shadow, a title and often a status                         | Every block of content          |
| Start number  | A bordered number, like the one on a jersey                                                            | Before every rider's name       |
| Jersey        | Yellow for general, green for points, white with red dots for mountains, white for youth               | Next to a classification's name |
| Stage type    | A small route profile, or a stopwatch for a time trial                                                 | Next to the type's name         |
| Progress      | A neutral pill. "In progress" is a red pill with a gently pulsing dot                                  | Races and stages                |
| Result status | A pastel pill with a dot: provisional is amber with a hollow dot, official green, corrected violet     | Every result and classification |
| Choice        | Soft cobalt, the one accent colour: links, focus, the selected tab and the current stage               | Tabs and the stage picker       |
| Movement      | ▲ 5, ▼ 3, = or "New"                                                                                   | Classifications                 |
| Route         | A straight road with sprints and climbs at their distance. It shows no heights, as we do not know them | Stage page                      |
| Notice        | A grey box that explains why something is missing. Pale red for an error                               | Empty states and errors         |

## Colour and type

- **Colours** are defined in `frontend/fan/src/styles/tokens.scss` on two levels. Raw scales of soft warm greys and pastel hues (`--neutral-50`, `--cobalt-600`, `--red-700`…) hold the values. Named tokens (`--color-surface`, `--color-official`…) point at them, and components use only the named tokens. A future theme only re-points the named tokens. A test checks the contrast of every text and background pair (ACC-4).
- **Elevation** has three levels of soft shadow: `--shadow-1` for panels, race cards and tabs at rest, `--shadow-2` for a hovered or selected card or tab, and `--shadow-3` for the sticky update notice and the skip link. Everything else is flat. Rows inside a panel are separated by 1 px hairlines.
- **Corners**: 6 px for start numbers and the stage picker, 10 px for notices and standings tiles, 16 px for panels and cards, and fully round for labels and tabs.
- **The font** is the one of the reader's device. It needs no download, so text appears at once. Digits in tables have equal widths, so times line up.
- **Text styles** are fixed pairs: page title 28/36 px, or 40/48 px from 640 px wide; panel title 20/28; leader line and race names 18/28; body and rider names 16/24; small text 13/20; labels 12/16.
- **Motion** is short and calm: 120 ms for colours and 200 ms for shadows. Only the live dot and the loading shapes move by themselves, and nothing moves when the reader asks for reduced motion.
- **Widths**: from 640 px the gaps and panel padding grow to 24 px, from 960 px a section can show two columns, and content is at most 1120 px wide.

## Pages

A page is a stack of sections. On a large screen, a section can place panels side by side.

| Page           | In order of importance                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| Races          | On now, upcoming, finished                                                                             |
| Race           | Leader and gap, latest result, general classification, stages, other leaders, teams, series            |
| Race, classic  | Result, teams, other races of the series. No stages or classifications                                 |
| Stage          | Result, sprints and climbs, riders out of the race, penalties                                          |
| Classification | Standings, with the choice of classification and stage above them                                      |
| Rider          | Place in every classification, stage results, penalties                                                |
| Team           | All riders with their places. On a phone only the general classification, as rider pages have the rest |

| State             | What the reader sees                                                 |
| ----------------- | -------------------------------------------------------------------- |
| Loading           | Grey shapes in the place of the content                              |
| Nothing there yet | Why it is empty, and when that changes                               |
| Updates stopped   | A message at the bottom with the age of the page, which stays usable |
| Not found, error  | What happened, and a link to continue                                |

## Administration app

The administration app is a close relative of the fan app. It uses the same colour scales, font, 4 px grid, status labels and start numbers, so a result looks the same on both sides. It differs where the work differs. Organisers and commissaires use a laptop, often under time pressure, and mostly the keyboard.

- **A workspace, not a page.** A slim dark app bar sits over three panes:
  - a tree of entity types: Races and Series, Teams and Riders, Users, and the Change log;
  - the list of items of the chosen type;
  - the form of the open item.
- **Commissaires see only Races and the Change log**, because they cannot change the rest.
- **What a user may not change is shown, not hidden.** A team, rider or series that another organiser also uses has a disabled checkbox. Its form is read-only and says why.
- **Accounts have no checkboxes.** They are deactivated in their form instead, and then have the outlined label "Deactivated".
- **The list** has a filter, a sort order and a New button. It has checkboxes to delete one or more items. Every row is exactly 56 px high, so the list can show only the rows on screen and stay fast with tens of thousands of riders.
- **Opening and ticking never look alike.** The open item has a pale cobalt wash. A ticked item only has a ticked box.
- **Denser than the fan app.** Body text is 14/20 px, controls are 32 px and table rows 40 px. Rows of entry tables are 44 px, as the team goes under the rider's name. Numbers typed during finish entry are 16/24 px and bold, so a wrong digit stands out.
- **Red means removal or an error.** Amber means "not final yet": provisional results, unsaved changes and warnings.
- **Every action with consequences asks first** and states its effect (UI-12). Ticking items shows a Delete button in the bar above the list. Its confirmation lists the effect for each item. When fans can see any of them, it asks to type the name of the item, or the number of items when several are ticked. A series counts as seen when it has races. After deleting, the bar says what was deleted. The dialog stays open to list what else happened: teams and riders deleted with a race, items someone else deleted first, and items that could not be deleted.
- **The change log** shows entries newest first, 50 at a time, with a button for older ones. Each entry has its time in the viewer's zone, who made the change, and what they did. The old and new values fold away under "Before and after". The log of everything also names the race of each entry, and links to its log.
- **Widths.** From 1200 px all three panes show. Below that the tree folds to icons. Below 840 px the list opens over the form. Tabs that do not fit, such as the sections of a stage with many sprints and climbs, scroll sideways. A fade at the edge shows that more are hidden, and the open tab is scrolled into view.
