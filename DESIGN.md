# Design document

The product and technical design of the Bicycle Race Platform, in a few pages.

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

The three primary audiences form one chain. Without any of them, the product does not work from start to finish. Team staff and media mostly need what fans need, so they use the same public pages. Organisers and commissaires have **separate roles**, because the people who run a race should not decide its results.

## MVP scope

The MVP covers one complete flow:

| Area            | Must                                                                      | Should                     |
| --------------- | ------------------------------------------------------------------------- | -------------------------- |
| Race setup      | Races, stages, teams, start lists, publishing, status, deletion           | -                          |
| Results         | Finishes, sprints, climbs, abandons, penalties, confirmation, corrections | Suggested same-time groups |
| Classifications | General, points, mountains                                                | Youth                      |
| Change log      | Record and view all changes                                               | -                          |
| Public pages    | Races, stages, classifications, riders, teams                             | -                          |
| Demo            | Seed data, demo accounts                                                  | Simulated race in progress |

**Anything can be deleted**, also after publishing, because data protection rules can require it. A team or rider with results in a published race becomes anonymous instead, so standings never change because of a deletion, and their details also leave the change log.

**Where we stand out:** every result and standing shows its status, **provisional**, **official** or **official, corrected**, with the time of the last change. A revised result can change who wears the leader's jersey, so viewers must be able to tell. Fans also see each rider's **movement** since the previous stage, not only their position.

### Left out, and why

| Feature                                  | Reason                                                                      |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| Team classification and team time trials | Each needs its own rules, and the main flow works without them              |
| Features for team staff and media        | The public pages cover their main needs                                     |
| Data import and export                   | Seed data and manual entry are enough to show the flow                      |
| Registration and account management      | Demo accounts cover both roles                                              |
| Notifications                            | Viewers see the latest state on the pages                                   |
| Removing deleted data from backups       | Backups come later (INT-6). Deleted data stays in a backup until it expires |
| Historical statistics, fantasy, betting  | Established products lead, or outside the product's purpose                 |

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

- **Position and time are independent.** Riders in a same-time group share an awarded time but keep their positions. Times are rounded down to whole seconds, with hundredths kept only for time trials.
- **General** = awarded times − time bonuses + time penalties, lowest wins. **Points** and **mountains** = points won − penalties, highest wins. **Youth** filters the general classification by date of birth.
- **A stage counts once its finish is recorded**, and the finish is saved only when every rider still in the race has an outcome. A partial finish would produce wrong standings.
- **Any outcome except "finished"** removes the rider from all classifications from that stage on. Earlier standings keep them.
- **Standings take the weakest status** of the stages they include. A cancelled stage counts for nothing.
- **Ties** are broken by UCI criteria (time trial hundredths, sum of positions, stage wins and so on), and finally by start number, so the same results always give the same order (INT-2).
- **A classic** has a race result, but no classifications.

## User flows

The main chain:

1. **Organiser sets up and publishes a race.** Create it as a draft, add stages with sprints and climbs (points and bonuses filled with defaults), add teams, riders and start numbers. A review lists everything that blocks publishing, with links to fix it.
2. **Organiser runs the race day.** Starts the stage (the first start locks the start list), then finishes it.
3. **Commissaire records and confirms results.** During the stage: non-starters, abandons, sprints and climbs, which appear on the stage page at once. After the finish: start numbers in finish order, by keyboard only, with names shown as they are typed to catch mistakes. Saving makes results public as provisional and recalculates all standings. After checking and adding penalties, the commissaire confirms, and everything becomes official together.
4. **Commissaire corrects a result**, even several stages later. A confirmation explains that official results become "corrected" and that later standings may change.
5. **Fan follows the race.** Races → race (current stage, leader and gap) → stage → classifications → rider or team. Pages of a race in progress update by themselves within 10 seconds, without moving the page (UI-6, PRF-2).

Further flows cover team staff and media checking facts, reviewing the change log, and watching a simulated stage: a commissaire starts it, it plays out sprints, climbs and the finish through the same services, and stops at provisional results for a person to confirm.

```text
┌──────────────────────────────┐     ┌──────────────────────────────────────────┐
│ Tour of Example 2026         │     │ Stage 3 › Results          [Provisional] │
│ In progress · after stage 3  │     │ [Finish] Sprint  Climb  Penalties        │
├──────────────────────────────┤     │ Pos No.  Rider    Recorded  Awarded      │
│ GENERAL        [Provisional] │     │ 1  [11]  Rider A  [5:00:00] [5:00:00] ┐  │
│ 1  Rider B   =       9:29:52 │     │ 2  [21]  Rider B  [5:00:00] [5:00:00] ┘  │
│ 2  Rider A   Up 1       0:00 │     │ 3  [31]  Rider C  [5:00:05] [5:00:05]    │
│ 3  Rider C   Up 1       0:42 │     │ Riders without an outcome: 0             │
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

| Component          | Responsible for                                              | Not responsible for                   |
| ------------------ | ------------------------------------------------------------ | ------------------------------------- |
| Gateway            | The only public port, routing, compression, security headers | Any application logic                 |
| Fan app            | Public pages, formatting times and gaps, live updates        | Anything that needs an account        |
| Administration app | Sign-in, race setup, result entry, change log                | Permissions, validation, calculations |
| API                | Every rule, permissions, calculation, change log, simulation | HTML, or how anything looks           |
| Database           | Storage, unique values, transactions                         | Calculations                          |

A `migrate` container updates the schema and adds seed data once, then stops, so `docker compose up` needs no manual steps. Both React applications are built to static files, and fans never download administration code. TypeScript types are generated from the API's OpenAPI description, so the two sides cannot drift apart unnoticed.

**Backend layers:** routes (HTTP and roles) → services (one function per action, the only code that changes data) → domain (pure rules) and data access (SQLAlchemy). The domain imports neither FastAPI nor SQLAlchemy, and the calculation has one entry point, `calculate_standings(race) -> list[Standings]`. Seed data and the simulation go through the same services as people do, so the same rules and change log apply.

## Data model

Tables follow the domain model closely. The additions:

| Table              | Addition                                                                              |
| ------------------ | ------------------------------------------------------------------------------------- |
| `race`             | `slug` for its address, and `version`, raised by every change                         |
| `result_set`       | `version`, to detect conflicting edits (INT-4)                                        |
| `standings`        | One row per stage and classification, with the ranking as JSON                        |
| `change_log_entry` | Old and new values as JSON. Only anonymising updates rows, and no code deletes them   |
| `start_list_entry` | Repeats `race_id`, so the database itself enforces unique riders and numbers per race |
| `user`, `session`  | scrypt password hash, role, and the hash of the session token                         |

## How a change moves through the system

1. The commissaire saves a section of results (finish, withdrawals, one sprint or climb, penalties), with the version it was based on.
2. The API checks the session, role and input, then in **one transaction**: locks the race row, checks the version and the current status, saves, **recalculates every standing from stage 1**, replaces the stored standings, writes the change log entry and raises the race version.
3. Open fan pages poll the race version every 5 seconds. When it changes, they reload only their own data, keeping scroll position and filters.

If any step fails, nothing is saved, and viewers never see results and standings that disagree (INT-1). Public reads use one `REPEATABLE READ` snapshot, and every answer carries the version it was built from.

## API

JSON over HTTP, in two separate parts. **`/api/public`** is read-only, ignores sessions and never returns drafts, so every viewer gets the same, cacheable answer. A draft returns the same 404 as a missing race (SEC-2). **`/api/admin`** needs a session and checks the role on every request.

- **Saves replace a whole section**, so repeating a save is harmless and the form matches the request.
- **Actions with consequences have their own address**, such as `POST …/publish` or `…/results/confirm`, which keeps permissions and log entries clear. Confirming sends the version, so a commissaire confirms only what they saw.
- **One error format** with a code and per-field messages, so forms show errors next to the field (UI-11). A `version_conflict` keeps the entered data and offers to load the saved results.
- **Times are whole seconds, moments are UTC**, riders are identified by start number. Formatting belongs to the applications.

## Key decisions and trade-offs

| Decision                                                                            | Why                                                                                                      | Cost we accept                                                                        | Reconsider when                                       |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **Python JSON API + two React SPAs**, no server rendering                           | Simplest way to combine the required stack. Static files are cheap to serve to many fans                 | Pages are empty without JavaScript, until they are pre-rendered                       | Search traffic matters                                |
| **FastAPI**, not Django                                                             | Validation and API docs from types. Django's templates and admin would go unused                         | No ready-made sign-in screens                                                         | -                                                     |
| **PostgreSQL**, not SQLite                                                          | Row locks, constraints, several writers, a clear path to scaling                                         | One more container                                                                    | -                                                     |
| **Recalculate everything and store it**, not partial updates or calculating on read | One simple path for corrections, cancellations and disqualifications. Fast reads                         | A disposable second copy; about 0.1 s per save for a 21-stage race, limit 1 s (PRF-1) | The timed test misses its target                      |
| **Poll a version number**, not WebSockets or server-sent events                     | Results arrive a few times per stage. Recovers by itself after a lost connection                         | Small constant requests, a few seconds of delay                                       | Live positions are added                              |
| **Change log beside current data**, not event sourcing                              | Answers "who changed what" without making every query harder. A log error cannot produce wrong standings | Past states cannot be rebuilt automatically                                           | Viewers need standings as published at a given moment |
| **One version per result set**                                                      | Matches confirmation, which covers the whole set                                                         | Occasional warnings when two people edit different sections                           | Several commissaires regularly share a stage          |
| **Synchronous Python**                                                              | The calculation is CPU work that would block an async event loop. Simpler to test                        | Fewer simultaneous requests per process                                               | Many open connections are needed                      |
| **Sessions in the database**, not JWT                                               | Signing out ends a session at once                                                                       | One query per administration request                                                  | -                                                     |
| **`SameSite` cookie + `Origin` check** against CSRF, no form tokens                 | The admin app sends only JSON from the same address                                                      | Scripts must send the header                                                          | Other systems need access                             |
| **Simulation inside the API**, not a worker container                               | A demo feature does not justify another service                                                          | Steps are claimed with `SKIP LOCKED`, so only one API copy runs each                  | Other background work is added                        |

**Security in short:** passwords hashed with scrypt; `HttpOnly` session cookie of which only a hash is stored; slowed sign-ins after five failures; roles checked in the API, never only in the app; a content security policy; only the gateway port is exposed; no container runs as root; demo accounts and default secrets only in demo mode. Public answers contain age, not date of birth (PRV-1).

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
- **Server-sent events:** PostgreSQL `NOTIFY` sends the new version only after a successful save, to a small separate service that holds the connections. Pages still load data through the CDN, and fall back to polling.
- **Live tracking** is a separate pipeline: trackers → receiver → message stream → position processor → one shared live snapshot every 2 seconds → CDN. Positions are frequent and approximate, results rare and exact, so they never share storage, and a tracking failure cannot affect results. Live gaps are labelled as estimates and never stored as standings. It needs stage routes as map lines and riders' consent first.
- **Pre-rendered fan pages** (SEO): a background renderer runs the same React app against the public API and writes HTML files after each relevant change. The cost is one rendering per change, not per visitor.
- **Hosting**, if deployed: AWS ECS with RDS, releases without downtime, and migrations that work with both the new and the previous release.

## Testing

Tests go where mistakes cost the most:

| What                                          | How                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Classifications, gaps, ties, movement, status | Unit tests without a database, including the worked example and every edge case          |
| Saving, corrections, conflicts, change log    | API tests against a real PostgreSQL                                                      |
| Permissions and drafts                        | Every change tried without an account and with the wrong role; drafts read as the public |
| Speed of recalculation                        | A timed test with 21 stages and 180 riders                                               |
| Formatting of times and gaps                  | Vitest                                                                                   |
