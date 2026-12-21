# Core design requirements

This document lists the qualities the platform needs beyond its features: how it should look, perform, protect data and be found. The [project goals](./1-goals.md) do not mention most of them, but a real product would need them.

They build on the other product documents, which take precedence if they disagree: [Target audiences](./2-target-audiences.md), [Competitors](./2-competitors.md) and [Features](./2-features.md).

## Priorities

| Priority | Meaning                                                              |
| -------- | -------------------------------------------------------------------- |
| Must     | Part of the MVP. Cheap to do now, or expensive to add later          |
| Should   | Added to the MVP if the main flow is finished                        |
| Later    | Needed for a public launch, but only described in the design for now |

If time runs short, the order is: data integrity, security, usability, performance, then SEO. This follows the rule that correct results come first.

## Data integrity

Wrong or lost results do more damage than any other failure.

| ID    | Requirement                                                                                                                                                                                                                                                                                                | Priority |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| INT-1 | Saving results is all or nothing. Viewers never see half-saved results, or standings that do not match the results                                                                                                                                                                                         | Must     |
| INT-2 | The same results always produce the same classifications, including the order of tied riders                                                                                                                                                                                                               | Must     |
| INT-3 | Impossible input is rejected with a clear message: a rider listed twice, a rider not on the start list, a finish time for a rider who already abandoned, a time faster than the winner's                                                                                                                   | Must     |
| INT-4 | If two commissaires edit the same results, the second is warned instead of silently overwriting the first                                                                                                                                                                                                  | Should   |
| INT-5 | Every change by a signed-in user is logged: who, when, what, and the old and new values. Entries cannot be edited or deleted in the app, except that deleting a rider or team also removes their personal data from earlier entries. Only signed-in users can see the log, each for the races they may see | Must     |
| INT-6 | Automatic backups, with a tested restore                                                                                                                                                                                                                                                                   | Later    |

## Security

| ID     | Requirement                                                                                                                                           | Priority |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| SEC-1  | The server checks on every request what the user may do. Hiding a button is not access control                                                        | Must     |
| SEC-2  | Draft races are hidden everywhere, including in the API. A public request for one gets the same answer as for a missing race                          | Must     |
| SEC-3  | Passwords are stored only as salted hashes, using an algorithm designed for passwords                                                                 | Must     |
| SEC-4  | Sign-in sessions expire, can be ended by signing out, and cannot be read by page scripts                                                              | Must     |
| SEC-5  | Changes are protected against requests forged by other sites (CSRF)                                                                                   | Must     |
| SEC-6  | All input is validated on the server. Text entered by users, such as penalty reasons, is never run as code or markup                                  | Must     |
| SEC-7  | Only the web entry point is reachable from outside the containers, not the database                                                                   | Must     |
| SEC-8  | Repeated failed sign-ins are slowed down                                                                                                              | Should   |
| SEC-9  | Security headers are set, including a content security policy                                                                                         | Should   |
| SEC-10 | Demo accounts and default secrets exist only in demo mode. Outside it, the system refuses to start with them                                          | Should   |
| SEC-11 | Two-step sign-in for all roles, and automatic checks for vulnerable dependencies                                                                      | Later    |
| SEC-12 | HTTPS is used wherever the site has a domain name. The local demo uses plain HTTP                                                                     | Should   |
| SEC-13 | No process that handles requests runs as root, in production or development. Application containers also have no extra system permissions             | Must     |
| SEC-14 | Organisers reach only races they own, and commissaires only published races they are chosen for. Any other race gets the same answer as a missing one | Must     |
| SEC-15 | A password that someone else set works only for choosing a new one. Deactivating an account ends its sessions at once                                 | Must     |

## Privacy and legal

| ID    | Requirement                                                                                                                                                                                                 | Priority |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| PRV-1 | Only rider data needed for a race is stored. Public pages and the public API show age, not the full date of birth                                                                                           | Must     |
| PRV-2 | Abandons are published without medical details                                                                                                                                                              | Must     |
| PRV-3 | No advertising or third-party tracking. Only cookies needed for signing in are used                                                                                                                         | Must     |
| PRV-4 | Seed data uses invented riders, teams and logos, so no real person is shown with made-up results or penalties                                                                                               | Must     |
| PRV-5 | A privacy notice, and a process for riders to request correction or removal of their data                                                                                                                   | Later    |
| PRV-6 | Data can be deleted also after publishing: by organisers what only they use, and by the administrator everything. Deleting a rider or team removes their personal data everywhere, including the change log | Must     |

## User interface

### All pages

| ID   | Requirement                                                                                                               | Priority |
| ---- | ------------------------------------------------------------------------------------------------------------------------- | -------- |
| UI-1 | Pages work from a width of 360 px. Standings keep position, rider and gap visible without sideways scrolling              | Must     |
| UI-2 | Every page has designed loading, empty, error and not-found states. An upcoming stage explains that it has no results yet | Must     |
| UI-3 | Times, gaps, dates and distances look the same everywhere. The leader shows a total time, other riders a gap              | Must     |
| UI-4 | Start times are shown in the viewer's local time zone, with the zone named                                                | Must     |
| UI-5 | Result status, classification leaders and stage types look the same on every page of the same application                 | Must     |
| UI-6 | Automatic updates do not move the page, reset filters or lose the reader's place                                          | Must     |
| UI-7 | If updates stop, the page keeps the last data and shows how old it is                                                     | Should   |
| UI-8 | Dark theme                                                                                                                | Later    |
| UI-9 | Interface in several languages. The MVP is in English only                                                                | Later    |

### Organiser and commissaire screens

| ID    | Requirement                                                                                                  | Priority |
| ----- | ------------------------------------------------------------------------------------------------------------ | -------- |
| UI-10 | Finish results can be entered by start number using only the keyboard                                        | Must     |
| UI-11 | Errors appear next to the field they concern, and entered data is kept                                       | Must     |
| UI-12 | Publishing, confirming, cancelling and correcting official results ask for confirmation and state the effect | Must     |
| UI-13 | Leaving a page with unsaved changes shows a warning                                                          | Should   |
| UI-14 | A commissaire can preview how results change the standings before confirming them                            | Later    |

## Accessibility

The target is [WCAG 2.2](https://www.w3.org/TR/WCAG22/) level AA.

| ID    | Requirement                                                                                          | Priority |
| ----- | ---------------------------------------------------------------------------------------------------- | -------- |
| ACC-1 | Colour is never the only signal. Jerseys, status and movement also have text or an icon with a label | Must     |
| ACC-2 | Everything works with a keyboard, and focus is always visible                                        | Must     |
| ACC-3 | Standings are real tables with headers, and form fields have labels                                  | Must     |
| ACC-4 | Text contrast is at least 4.5:1, or 3:1 for large text                                               | Must     |
| ACC-5 | Screen readers announce important live updates without interrupting the user                         | Should   |
| ACC-6 | A full accessibility audit, including tests with screen reader users                                 | Later    |

## Performance

Targets assume a large race: 21 stages and about 180 riders. Page targets follow Google's [Core Web Vitals](https://web.dev/articles/vitals) and apply to a mid-range phone on a 4G connection.

| ID    | Requirement                                                                                                     | Priority |
| ----- | --------------------------------------------------------------------------------------------------------------- | -------- |
| PRF-1 | Recalculating every classification of a race takes less than 1 second                                           | Must     |
| PRF-2 | A saved result reaches open public pages within 10 seconds                                                      | Must     |
| PRF-3 | 95% of public API reads finish within 200 ms on the server                                                      | Should   |
| PRF-4 | Main content appears within 2.5 seconds, pages respond within 200 ms, and layout shift stays below 0.1          | Should   |
| PRF-5 | Public pages do not download the code for organiser and commissaire screens                                     | Should   |
| PRF-6 | Public responses can be cached and shared between viewers. Signed-in and draft data never enters a shared cache | Later    |

Support for many concurrent viewers is design only and belongs in the scaling document.

## SEO and sharing

Many fans arrive from a search engine or a shared link, usually to a specific stage. This applies only to public pages.

| ID    | Requirement                                                                                                                                                  | Priority |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| SEO-1 | Addresses are readable and permanent, such as `/races/tour-of-example-2026/stages/4`                                                                         | Must     |
| SEO-2 | Each page has its own title, such as "Stage 4 results – Tour of Example 2026"                                                                                | Must     |
| SEO-3 | Missing pages return a real "not found" response (HTTP 404)                                                                                                  | Should   |
| SEO-4 | Public pages are rendered ahead of time: the first response includes the main content, and can be read without JavaScript. Live data may be loaded by script | Should   |
| SEO-5 | Sign-in, organiser and commissaire pages are excluded from search engines                                                                                    | Should   |
| SEO-6 | The first response also includes a description and a link preview for shared links                                                                           | Should   |
| SEO-7 | A sitemap, canonical addresses and [SportsEvent](https://schema.org/SportsEvent) structured data                                                             | Later    |

SEO-3, SEO-4 and SEO-6 are met together by one later step, described in [Architecture](./3-architecture.md#later-step-pre-rendered-fan-pages). Until then, search engines must run JavaScript to read a page and its description, link previews are the same for every page, and a missing page shows a "not found" message without the 404 status.

## Reliability and operations

| ID     | Requirement                                                                                                                                     | Priority |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| OPS-1  | Data survives a restart. Starting again does not duplicate or reset seed data                                                                   | Must     |
| OPS-2  | Services wait for the ones they depend on, and the database schema is created or updated automatically                                          | Must     |
| OPS-3  | Once started, the app needs no internet access. Fonts, icons and scripts are served locally                                                     | Must     |
| OPS-4  | Dependency versions are locked, so every build gives the same result                                                                            | Must     |
| OPS-5  | Server errors are logged with enough context to investigate, without passwords or session data                                                  | Must     |
| OPS-6  | The latest two versions of Chrome, Edge, Firefox and Safari are supported, including on phones                                                  | Should   |
| OPS-7  | Monitoring and alerts, and an availability target during races                                                                                  | Later    |
| OPS-8  | Deploying a release, or going back to the previous one, causes no noticeable downtime                                                           | Later    |
| OPS-9  | After a failure of our own application or server, the site recovers by itself within minutes. Failures of the hosting provider are out of scope | Later    |
| OPS-10 | The system works correctly with one or several copies running at the same time                                                                  | Should   |
| OPS-11 | Migrations work with both the new and the previous release, and do not block visitors                                                           | Should   |

## How to check them

| Area                        | Check                                                                                                                                              |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data integrity              | Automated tests for classifications, invalid input, conflicting edits and change log entries                                                       |
| Security and privacy        | Automated tests that try each change without an account and with the wrong role, and read drafts as a public user                                  |
| Interface and accessibility | Main flows completed at 360 px and using only the keyboard, plus an automated accessibility check                                                  |
| Performance                 | Timed recalculation of a full-size race, and a Lighthouse report for the main public pages                                                         |
| SEO                         | Open each page type by its address and check its title and description. Once pages are pre-rendered, inspect the first response without JavaScript |
| Reliability                 | `docker compose up` on a clean machine, then a restart                                                                                             |
