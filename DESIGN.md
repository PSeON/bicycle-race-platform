# Design document

The product and technical design of the Bicycle Race Platform.

# Part 1. Product design

## The opportunity

Existing products fall into two groups that rarely meet:

- **Fan products**, such as ProCyclingStats or the Tour de France app, show results, but nobody can run a race with them.
- **Timing and scoring tools**, such as RACE RESULT or CrossMgr, produce results, but are built for timing staff and need spreadsheets or manual configuration for stage races.

The platform connects the two: **an organiser sets up a race, a commissaire records what happened, and fans at once see clear standings that say whether they are official.** It does not compete on historical statistics, GPS tracking or timing hardware, where established products are far ahead.

## Users

| Audience     | Main goal                                   | Key needs                                                                                      | MVP priority |
| ------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------ |
| Fans         | Follow a race and understand who is winning | The state of the race at a glance, how the last stage changed it, works on a phone, no account | Primary      |
| Commissaires | Produce correct official results            | Fast entry under time pressure, same-time groups, corrections, trust in the calculation        | Primary      |
| Organisers   | Set up and run a race                       | One setup flow for tours and classics, mistakes caught before race day, a draft until ready    | Primary      |
| Team staff   | Know where their riders stand               | All of a team's riders and gaps in one place                                                   | Secondary    |
| Media        | Report accurate facts quickly               | Whether a result is official or corrected, permanent links                                     | Secondary    |

The three primary audiences form one chain, and the product works only with all of them. Team staff and media use the same public pages as fans. Organisers and commissaires have **separate roles**, because the people who run a race should not decide its results. Organisers work only with their own races, and commissaires only with those they are chosen for. A single **administrator** adds users and can step in anywhere, including in results, and the change log shows it.

## MVP scope

The MVP covers one complete flow, and everything in this table is built:

| Area            | Must                                                                      | Should                     |
| --------------- | ------------------------------------------------------------------------- | -------------------------- |
| Race setup      | Races, stages, teams, start lists, publishing, status, deletion           | -                          |
| Results         | Finishes, sprints, climbs, abandons, penalties, confirmation, corrections | -                          |
| Classifications | General, points, mountains                                                | Youth                      |
| Change log      | Record and view all changes                                               | -                          |
| Public pages    | Races, stages, classifications, riders, teams                             | -                          |
| Users           | Three roles, race owners, chosen commissaires, passwords                  | -                          |
| Demo            | Seed data, demo accounts                                                  | Simulated race in progress |

**Anything can be deleted**, because data protection rules can require it. A team or rider with results in a published race becomes anonymous instead, so standings stay the same.

**Where we stand out:** every result and standing shows its status, **provisional**, **official** or **official, corrected**, with the time of the last change. A revised result can change who wears the leader's jersey, so viewers must be able to tell.

### Left out, and why

| Feature                                                                                                        | Reason                                                         |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Team classification and team time trials                                                                       | Each needs its own rules, and the main flow works without them |
| Features for team staff and media                                                                              | The public pages cover their main needs                        |
| Suggested same-time groups                                                                                     | Typing `=` already gives a rider the time of the one ahead     |
| Data import and export                                                                                         | Seed data and manual entry are enough to show the flow         |
| Self-registration, email invitations and password recovery                                                     | Need an email service. The administrator resets passwords      |
| Notifications                                                                                                  | Viewers see the latest state on the pages                      |
| Historical statistics, fantasy, betting                                                                        | Established products lead, or outside the product's purpose    |
| Content management (CMS) for fan pages to let organisers add race reports, photos, and rider and team profiles | Time constraints                                               |
| Automated Lighthouse tests of the fan pages                                                                    | Time constraints                                               |

## Domain model

**Principle: store what happened, calculate the rest.** Setup and results are recorded. Classifications are always calculated and never edited by hand.

| Group           | Concepts                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Setup           | **Race series** (optional) groups **races**. A race is a stage race or a **classic**, which has exactly one **stage**. A stage has **scoring locations**: one finish, and any intermediate sprints and categorised climbs, each with points and time bonuses by place. **Teams** and **riders** exist on their own and enter a race through **team entries** and a **start list** with unique start numbers |
| Results         | One **result set** per stage, confirmed as a whole. It holds an **outcome** per rider (finished, did not start, abandoned, outside time limit, disqualified), **passages** at sprints and climbs, and **penalties** with a reason                                                                                                                                                                           |
| Classifications | **Standings** of each kind (general, points, mountains, youth) after each stage, with rank, score, gap and movement                                                                                                                                                                                                                                                                                         |
| Change log      | Who changed what, when, with old and new values. Never used in a calculation                                                                                                                                                                                                                                                                                                                                |

Three statuses are easy to confuse, so each has one owner:

| Status      | Belongs to     | Values                                        | Set by      |
| ----------- | -------------- | --------------------------------------------- | ----------- |
| Publication | Race           | Draft, published                              | Organiser   |
| Progress    | Race and stage | Upcoming, in progress, finished, cancelled    | Organiser   |
| Result      | Result set     | Provisional, official, official and corrected | Commissaire |

**Key rules**, checked against the UCI road regulations:

- **Position and time are independent.** Riders in a same-time group share an awarded time but keep their positions, and a rider held up near the finish can get the time of an earlier group. Nobody is faster than the winner. Times are rounded down to whole seconds, with hundredths kept only for time trials.
- **General** = awarded times − time bonuses + time penalties, lowest wins. **Points** and **mountains** = points won − penalties, highest wins. **Youth** filters the general classification by date of birth.
- **A stage counts once its finish is recorded**, and the finish is saved only when every rider still in the race has an outcome. A partial finish would produce wrong standings.
- **Any outcome except "finished"** removes the rider from all classifications from that stage on. Earlier standings keep them.
- **Standings take the weakest status** of the stages they include. A cancelled stage counts for nothing.
- **Ties** are broken by UCI criteria (time trial hundredths, sum of positions, stage wins and so on), and finally by start number, so the same results always give the same order.
- **A classic** has a race result, but no classifications.

## User flows

The main chain:

1. **Organiser sets up and publishes a race:** a draft with stages, sprints, climbs, teams and start numbers. The app lists everything that still blocks publishing.
2. **Organiser runs the race day.** Starts the stage (the first start locks the start list), then finishes it.
3. **Commissaire records and confirms results.** Sprints, climbs and abandons during the stage, then the finish order, by keyboard only. Saving publishes provisional results and recalculates all standings. After a check, confirming makes everything official together.
4. **Commissaire corrects a result**, even several stages later. A confirmation explains that official results become "corrected" and that later standings may change.
5. **Fan follows the race.** Races → race (current stage, leader and gap) → stage → classifications → rider or team. Until the race is over, pages update by themselves within 10 seconds.

**To try it without typing**, the demo commissaire simulates the next stage: in two minutes it plays out sprints, climbs and the finish through the same services, and stops at provisional results for a person to confirm.

```text
┌──────────────────────────────┐     ┌──────────────────────────────────────────┐
│ Tour of Example 2026         │     │ Stage 3 › Results          [Provisional] │
│ In progress · after stage 3  │     │ [Finish] Sprint  Climb  Penalties        │
├──────────────────────────────┤     │ Pos No.  Rider    Time       Gap         │
│ GENERAL        [Provisional] │     │ 1  [11]  Rider A  [5:00:00]  –      ┐    │
│ 1  Rider B   =       9:29:52 │     │ 2  [21]  Rider B  [=      ]  +0:00  ┘    │
│ 2  Rider A   Up 1       0:00 │     │ 3  [31]  Rider C  [+5     ]  +0:05       │
│ 3  Rider C   Up 1       0:42 │     │ Every rider has an outcome.              │
│ Points · Mountains · All ›   │     │                [Save] [Confirm results…] │
└──────────────────────────────┘     └──────────────────────────────────────────┘
  Fan race page, on a phone            Commissaire result entry
```

# Part 2. Technical design

## Architecture

```mermaid
flowchart LR
    B[Browser] --> G[Gateway<br/>Caddy]
    G -- "/" --> FA[Fan app<br/>static files]
    G -- "/admin" --> AD[Administration app<br/>static files]
    G -- "/api" --> A[API<br/>Python, FastAPI]
    A --> D[(PostgreSQL)]
```

The gateway is the only public port. The API holds every rule: permissions, validation and calculation. The two applications only show and collect data, and fans never download administration code.

A `migrate` container updates the schema and adds seed data once, then stops, so `docker compose up` needs no manual steps. TypeScript types are generated from the API's OpenAPI description, so the two sides cannot drift apart unnoticed.

**Backend layers:** routes (HTTP and roles) → services (one function per action, the only code that changes data) → domain (pure rules) and data access (SQLAlchemy). The domain imports neither FastAPI nor SQLAlchemy, and the calculation has one entry point, `calculate_standings(race) -> list[Standings]`. Seed data and the simulation go through the same services as people do, so the same rules and change log apply.

## Data model

Tables follow the domain model closely. The additions:

| Table              | Addition                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `race`             | `slug` for its address, and `version`, raised by every change                                |
| `result_set`       | `version`, to detect conflicting edits                                                       |
| `standings`        | One row per stage and classification, with the ranking as JSON                               |
| `change_log_entry` | Old and new values as JSON. Only anonymising updates rows, and no code deletes them          |
| `start_list_entry` | Repeats `race_id`, so the database itself enforces unique riders and numbers per race        |
| `user`, `session`  | scrypt password hash, role, whether the account is active, and the hash of the session token |
| `race_commissaire` | The commissaires chosen for each race. The owner is a column of `race`                       |

## How a change moves through the system

1. The commissaire saves a section of results (finish, withdrawals, one sprint or climb, penalties), with the version it was based on.
2. The API checks the session, role and input, then in **one transaction**: locks the race row, checks the version and the current status, saves, **recalculates every standing from stage 1**, replaces the stored standings, writes the change log entry and raises the race version.
3. Open fan pages poll the race version every 5 seconds, and reload their data when it changes.

If any step fails, nothing is saved, and viewers never see results and standings that disagree. Public reads use one `REPEATABLE READ` snapshot, and every answer carries the version it was built from.

## API

JSON over HTTP, in two separate parts. **`/api/public`** is read-only, ignores sessions and never returns drafts, so every viewer gets the same, cacheable answer. A draft returns the same 404 as a missing race. **`/api/admin`** needs a session and checks the role and the access to the race on every request. Someone else's race also returns 404.

- **Saves replace a whole section**, so repeating a save is harmless and the form matches the request.
- **Actions with consequences have their own address**, such as `POST …/publish` or `…/results/confirm`, which keeps permissions and log entries clear. Confirming sends the version, so a commissaire confirms only what they saw.
- **One error format** with a code and per-field messages, so forms show errors next to the field. A `version_conflict` keeps the entered data and offers to load the saved results.
- **Times are whole seconds, moments are UTC**, riders are identified by start number. Formatting belongs to the applications.

## Key decisions and trade-offs

| Decision                                                                            | Why                                                                                                      | Cost we accept                                                                | Reconsider when                                       |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| **Python JSON API + two React SPAs**, no server rendering                           | Simplest way to combine the required stack. Static files are cheap to serve to many fans                 | Pages are empty without JavaScript, until they are pre-rendered               | Search traffic matters                                |
| **FastAPI**, not Django                                                             | Validation and API documentation come from the types. Django's templates and admin would go unused       | No ready-made sign-in screens                                                 | -                                                     |
| **PostgreSQL**, not SQLite                                                          | Row locks, constraints, several writers, a clear path to scaling                                         | One more container                                                            | -                                                     |
| **Recalculate everything and store it**, not partial updates or calculating on read | One simple path for corrections, cancellations and disqualifications. Fast reads                         | A disposable second copy; about 0.1 s per save for a 21-stage race, limit 1 s | The timed test misses its target                      |
| **Poll a version number**, not WebSockets or server-sent events                     | Results arrive a few times per stage. Recovers by itself after a lost connection                         | Small constant requests, a few seconds of delay                               | Live positions are added                              |
| **Change log beside current data**, not event sourcing                              | Answers "who changed what" without making every query harder. A log error cannot produce wrong standings | Past states cannot be rebuilt automatically                                   | Viewers need standings as published at a given moment |
| **Sessions in the database**, not JWT                                               | Signing out ends a session at once                                                                       | One query per administration request                                          | -                                                     |
| **Simulation inside the API**, not a worker container                               | A demo feature does not justify another service                                                          | Each step locks its race with `SKIP LOCKED`, so only one API copy runs it     | Other background work is added                        |

**Security in short:** scrypt password hashes; `HttpOnly`, `SameSite` session cookies stored only as a hash, with an `Origin` check against CSRF; sign-ins blocked for a while after five failures; roles and access to races checked in the API; first passwords that must be replaced; a content security policy; demo accounts only in demo mode. Public answers contain age, not date of birth.

## Scaling and evolution

Writing does not grow with the audience: a race has a handful of commissaires, and races are locked separately. Reading does. 100,000 viewers polling every 5 seconds would mean 20,000 requests per second, but the answers are the same for everyone, so the solution is to **share them, not to add servers**.

| Step | Change                                 | Take it when                                                |
| ---- | -------------------------------------- | ----------------------------------------------------------- |
| 1    | A CDN in front of the site and the API | Before any public launch with a large audience              |
| 2    | Several API containers                 | One container is too busy, or its failure must be invisible |
| 3    | A read-only database copy              | Reads that miss the cache slow down saving                  |
| 4    | Server-sent events instead of polling  | Updates must arrive within about a second                   |

- **Caching:** the version is cached for 1 second; race data is requested with `?v=<version>`, so it can be cached for a long time and never needs clearing. With the CDN merging requests, the API load no longer depends on the audience, and a result still reaches viewers within about 7 of the allowed 10 seconds.
- **Several API copies** need no other change: the API keeps no state in memory, and locks and sign-in counters live in the database.
- **Live tracking** is a separate pipeline: trackers → receiver → message stream → position processor → one shared live snapshot every 2 seconds → CDN. Positions are frequent and approximate, results rare and exact, so they never share storage, and a tracking failure cannot affect results.
- **Pre-rendered fan pages** would help search engines and link previews. A background renderer runs the same React app against the public API and writes HTML files after each relevant change, so the cost is per change, not per visitor.
- **Hosting**, if deployed: containers on AWS with a managed PostgreSQL. A new release starts beside the old one and takes over once it is healthy, so there is no downtime. Migrations therefore work with both releases.

## Testing

Tests go where mistakes cost the most: classifications, ties and corrections as unit tests without a database; saving, conflicts, permissions and the simulation against a real PostgreSQL; the recalculation of 21 stages with 180 riders against the clock; and the logic of result entry in the browser code. Complete screens are checked by hand in Chrome.

## Visual design

The design systems and the artboards of the fan pages are Claude artifacts, and they are the source of truth for the look of each app.

| Link                                              | Description                  |
| ------------------------------------------------- | ---------------------------- |
| https://claude.ai/artifact/7hoiy23fErYzVVF4TjSdRh | Design system                |
| https://claude.ai/artifact/FybXfGRM9C1mxuMsqHXVLe | Fan website artboards        |
| https://claude.ai/artifact/7d7mgUDDNKz9q61UNguKuC | Administration design system |
