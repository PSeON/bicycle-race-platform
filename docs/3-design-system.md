# Design system

This document describes how the fan app looks and why. The rules for writing styles are in [CSS conventions](./4-css-conventions.md).

**Status: proposed.** It covers only the fan app. The administration app has its own look.

## See it

Start the fan app with `scripts/dev-fan.sh` and open http://localhost:8081/design. It shows every colour, text style, label and icon, and links to sample versions of all pages and states.

- **The sample pages are the app's real pages** with fixed sample data, so there is no separate mockup that could become outdated.
- **They exist only in development.** A build leaves them out.
- **Screenshots** of any address at phone and desktop size, with a report of browser errors and content that is too wide: `node tools/screenshots/takeScreenshots.mjs <output folder> <address>`. This needs Chrome, and `npm ci --ignore-scripts` in `tools/screenshots` once.

## Principles

1. **The answer first.** Each page starts with what a fan came for, such as who leads and by how much.
2. **The look of the race.** The decoration comes from cycling: a road, pinned start numbers and leaders' jerseys. Everything else stays plain.
3. **Designed for a phone**, then given more room on larger screens.
4. **Colour always has a partner.** A word, shape or icon says the same thing (ACC-1).

## Elements

| Element       | Appearance                                                                                             | Where                           |
| ------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Page band     | Dark, with a broken line at its lower edge, like a road                                                | Top of every page               |
| Panel         | White, with a title and often a status                                                                 | Every block of content          |
| Start number  | A bordered number, like the one on a jersey                                                            | Before every rider's name       |
| Jersey        | Yellow for general, green for points, white with red dots for mountains, white for youth               | Next to a classification's name |
| Stage type    | A small route profile, or a stopwatch for a time trial                                                 | Next to the type's name         |
| Progress      | Outlined text. Only "in progress" is filled with red                                                   | Races and stages                |
| Result status | Provisional is amber with a dashed outline, official is green, and official, corrected is purple       | Every result and classification |
| Movement      | ▲ 5, ▼ 3, = or "New"                                                                                   | Classifications                 |
| Route         | A straight road with sprints and climbs at their distance. It shows no heights, as we do not know them | Stage page                      |
| Notice        | A grey box that explains why something is missing. Red for an error                                    | Empty states and errors         |

## Colour and type

- **Colours** are defined in `frontend/fan/src/styles/tokens.scss`, named by purpose. A test checks the contrast of every text and background pair (ACC-4).
- **The font** is the one of the reader's device. It needs no download, so text appears at once. Digits in tables have equal widths, so times line up.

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
