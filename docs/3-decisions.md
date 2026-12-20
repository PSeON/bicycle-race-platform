# Key decisions and trade-offs

This document explains what the main technical choices cost, which alternatives were weighed, and what would make us change our minds. The choices themselves are described in [Technical design](./3-tech-design.md), which also covers the reasons for each technology, database sessions and pre-rendering.

**Status: proposed.** So far only the project setup is built, and nothing has been measured.

## Summary

| Decision                                                                            | Main cost we accept                                         |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [Poll a version number](#live-updates-poll-a-version-number)                        | Many small requests, and a delay of a few seconds           |
| [Store calculated standings](#standings-stored-not-calculated-on-read)              | A second copy of data that must be replaced on every change |
| [Keep a change log, not an event history](#history-a-change-log-not-event-sourcing) | Past states cannot be rebuilt automatically                 |
| [Use one version per result set](#conflicting-edits-one-version-per-result-set)     | Occasional warnings when two people edit different sections |
| [Write synchronous Python](#python-code-synchronous)                                | Fewer simultaneous requests per process                     |
| [Check the request's origin](#forged-requests-check-the-origin)                     | Only browsers can use the administration API easily         |
| [Run the simulation inside the API](#simulation-inside-the-api)                     | Only one API process for now                                |

## Live updates: poll a version number

| Option                  | Delay                      | Cost                                                                                    |
| ----------------------- | -------------------------- | --------------------------------------------------------------------------------------- |
| **Poll the version**    | Up to the polling interval | Constant small requests, even when nothing changes                                      |
| Poll the full page data | Same                       | Simplest, but sends the whole page every time                                           |
| Server-sent events      | Almost none                | One open connection per viewer, plus reconnecting and a way to notify every API process |
| WebSockets              | Almost none                | The same, and two-way messages that viewers do not need                                 |

Results arrive a few times per stage, not every second, so a short delay is hardly noticeable. Polling also recovers by itself: after a lost connection, the next request simply works.

**Reconsider when** live positions are added, or the polling traffic costs more than open connections. [Scaling](./3-3-scaling.md#from-polling-to-server-sent-events) describes the change.

## Standings: stored, not calculated on read

| Option                                          | Benefit                                      | Problem                                                                                                   |
| ----------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Recalculate everything on save and store it** | One simple path for every change, fast reads | Saving does more work                                                                                     |
| Calculate on every read                         | Nothing to keep in step                      | The same work is repeated for each viewer                                                                 |
| Update only the affected standings              | Least work per save                          | Corrections, cancelled stages and disqualifications each need special handling, where mistakes are likely |
| Calculate in SQL views                          | No Python code for it                        | Tie-breaking is hard to express and to test                                                               |

The ranking is stored as JSON rather than one row per rider. It is always read whole, and a full tour would otherwise need up to about 15,000 rows (84 standings of 180 riders), replaced on each save. The cost is that questions such as "every race this rider led" cannot be answered with a simple query.

**Reconsider when** the timed test misses its target, or statistics across races become a feature.

## History: a change log, not event sourcing

With event sourcing, the log of changes would be the main record and everything else would be built from it. It would allow viewing any past state, but makes every query and database change harder.

We store the current results and write a log entry beside them. The log answers who changed what. It does not drive the system, so an error in an entry can never produce wrong standings.

**Reconsider when** viewers need to see the standings as they were published at a given moment.

## Conflicting edits: one version per result set

Two protections work together. The lock prevents two saves from mixing, and the version detects a save based on old data.

The version covers the whole result set, because a commissaire confirms it as a whole. As a result, a commissaire entering a sprint is warned if a colleague has just saved a climb, even though the two do not clash. A version per section would avoid this, but confirming would then have to compare several versions.

Race setup has no such check, and the last save wins. Setup is slower work, usually done by one person, and the change log shows what was replaced.

**Reconsider when** several commissaires regularly record the same stage together.

## Python code: synchronous

FastAPI supports both styles. Asynchronous code handles many waiting requests well, but the calculation keeps the processor busy and would delay every other request in the process. Synchronous routes run in separate threads, and the code is easier to read and test.

Threads do not make the calculation itself faster, and other requests may slow down slightly while it runs. This is acceptable because saves are rare compared with reads.

**Reconsider when** the API must hold many open connections. That would be a separate small service, not a rewrite.

## Forged requests: check the origin

The usual protection is a secret token in every form. Here the administration app sends only JSON from the same address, so the `SameSite` cookie and the `Origin` check are enough, with nothing to store or renew.

Scripts and other tools must send the same header. They should eventually get their own access keys instead of a user's session.

**Reconsider when** the administration app moves to a different site, or other systems need access.

## Simulation: inside the API

A separate worker container would be cleaner, but adds a service to start and monitor for a demo feature. Inside the API, the simulation uses the services directly.

The cost is that the API runs as one process, because a second one would carry out each step again.

**Reconsider when** a second API process is needed. [Scaling](./3-3-scaling.md#several-api-containers) describes the fix.

## What the technology choices cost

| Choice                                         | What we give up                                                                                                                                    |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| FastAPI                                        | Ready-made sign-in and administration screens. We write a small sign-in ourselves                                                                  |
| PostgreSQL                                     | Starting without waiting for a database, and tests that need no container                                                                          |
| SQLAlchemy models separate from domain types   | Some code that only copies data between the two                                                                                                    |
| Two single-page applications                   | Content in the first response, until pages are pre-rendered                                                                                        |
| React Router for loading data, no data library | Ready-made caching and retries. Polling and "last updated" are our own small code                                                                  |
| Plain SCSS, no component library               | Automatic protection against clashing class names, and ready-made accessible components. Dialogs and menus use native HTML elements where possible |
| scrypt                                         | Argon2, often the first recommendation today, which would add a dependency                                                                         |

## Withdrawn abandons: "did not start" on the next stage

When an abandon is withdrawn, the finishes of later stages no longer cover every rider in the race. The rule is in [Domain modelling](./2-3-domain-modelling.md#edge-cases).

| Option                                                 | Effect                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| **Record "did not start" on the next recorded stage**  | Every finish stays complete. The commissaire may need to correct that stage too |
| Reject the change until the later stages are corrected | Cannot work: those stages reject the rider, who still counts as out of the race |
| Change several stages in one save                      | Most exact, but needs its own screen for a rare case                            |

The cost is that a "did not start" can be wrong until someone corrects it, and that an official later stage becomes marked as corrected.
