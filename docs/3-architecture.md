# Architecture

This document explains how each part of the system works, one topic at a time, together with its trade-offs. For the whole picture, read [Technical design](./3-tech-design.md) first. Fields and racing rules are in [Domain modelling](./2-domain-modelling.md).

## Contents

- [Code layout](#code-layout)
- [Data model](#data-model)
- [Saving changes](#saving-changes)
- [Calculation](#calculation)
- [Reading data and live updates](#reading-data-and-live-updates)
- [API](#api)
- [Security](#security)
- [Frontend applications](#frontend-applications)
- [Later step: pre-rendered fan pages](#later-step-pre-rendered-fan-pages)
- [Startup, seed data and simulation](#startup-seed-data-and-simulation)
- [Testing](#testing)

## Code layout

```text
backend/
  app/
    routes/       public and administration, kept in separate modules
    services/     setup, progress, results, simulation
    domain/       calculation, validation, status rules
    data/         models and queries
    seed/         invented races, teams and riders
    settings.py   read from environment variables
    prepare.py    run by the "migrate" container
    add_account.py, reset_password.py   commands for the administrator's account
  migrations/
  tests/
  lint.py         fixes, formats and checks the code of the backend
  openapi.json    description of the API, written by write_openapi.py
frontend/
  fan/            package, image and web server configuration
    src/          code of the application
  admin/          the same for administration
  shared/         logic used by both, without components or styles
  buildTools/     build check for components, lint rules
gateway/          Caddy configuration and image, without application files
scripts/          shortcuts for the development commands in the README
tools/apiTypes/   separate package that generates API types
docker-compose.yml       production
docker-compose.dev.yml   development servers
```

### Backend layers

```text
routes      HTTP only: read the request, check the role, return a response
   ↓
services    one function per action: "save finish", "confirm results"
   ↓              ↓
domain      data access
pure rules  SQLAlchemy models and queries
```

- **Domain** takes plain data and returns standings. It does not import FastAPI or SQLAlchemy.
- **Services** are the only code that changes data. Routes, seed data and the simulation all call them, so the same rules and change log apply to all three.
- **Dependencies point one way:** routes → services → domain and data. A test checks that `domain` imports nothing from the other packages.

### Why synchronous Python

FastAPI supports both styles. Asynchronous code handles many waiting requests well, but the calculation keeps the processor busy and would delay every other request in the process. Synchronous routes run in separate threads, and the code is easier to read and test.

Threads do not make the calculation itself faster, and other requests may slow down slightly while it runs. This is acceptable because saves are rare compared with reads.

**Reconsider when** the API must hold many open connections. That would be a separate small service, not a rewrite.

## Data model

Tables follow the [domain model](./2-domain-modelling.md) closely. The differences are:

| Table              | Addition                                                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `race`             | `slug` for its address, and `version`, a number that increases with every change. Its owner is empty only if the change log did not name one when owners were introduced |
| `rider`, `team`    | `slug` for their addresses, and whether they are anonymous                                                                                                               |
| `result_set`       | `version`, used to detect conflicting edits (INT-4), and whether the finish is recorded                                                                                  |
| `standings`        | One row per race, stage and classification, with the ranking as JSON                                                                                                     |
| `change_log_entry` | Old and new values as JSON, the race name as text, and whether the simulation made the change                                                                            |
| `user`, `session`  | Password hash, role, whether the account is active and must choose a new password, and session expiry                                                                    |
| `race_commissaire` | The commissaires chosen for each race                                                                                                                                    |
| `simulation_step`  | Planned steps, when each is due and whether it is done                                                                                                                   |

### Keys and rules

This table lists only keys and rules that the fields do not make obvious.

| Table              | Unique                                    | Other rules                                                                                                                                           |
| ------------------ | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `race`             | `slug`                                    | Deleting its series clears the link. Deleting it deletes its stages, start list, results and standings, and clears the link of its change log entries |
| `team`, `rider`    | `slug`                                    | Anonymising clears the details and replaces the slug with one made from the id, such as `removed-rider-482`                                           |
| `stage`            | race + number                             |                                                                                                                                                       |
| `scoring_location` | stage, for rows of kind "finish"          | Distance is not negative                                                                                                                              |
| `team_entry`       | race + team                               |                                                                                                                                                       |
| `start_list_entry` | race + rider, race + start number         | Has its own `race_id`, see below                                                                                                                      |
| `result_set`       | stage                                     |                                                                                                                                                       |
| `stage_outcome`    | result set + rider, result set + position | Position and awarded time are present exactly when the outcome is "finished"                                                                          |
| `passage`          | location + rider, location + place        |                                                                                                                                                       |
| `penalty`          | -                                         | A rider can have several. Amount is above zero, reason is not empty                                                                                   |
| `standings`        | stage + classification                    |                                                                                                                                                       |
| `change_log_entry` | -                                         | Indexed by race and time. Only anonymising updates rows, to remove personal data from old and new values. No code deletes rows                        |
| `user`             | username                                  | At most one administrator, by a unique index on that role alone                                                                                       |
| `race_commissaire` | race + user                               | Deleted with its race                                                                                                                                 |
| `session`          | token hash                                | Deleted with its user                                                                                                                                 |
| `failed_sign_in`   | -                                         | Indexed by source and time. The source is a hash of the username and network address                                                                  |
| `simulation_step`  | stage + order                             | Indexed by due time, for steps not yet done                                                                                                           |

- **`start_list_entry` repeats the race** already known through its team entry. Without it, the database could not check that a rider or number is unique across teams. A combined foreign key to `team_entry` (id and race) keeps the two equal.
- **Some rules need several tables**, so services check them: a published race has a stage and a start list, every stage has a finish, and a result refers only to riders of the same race.
- **Slugs do not change after publishing**, so shared links keep working (SEO-1).
- **`Place` has no table.** Its city and country are columns of `stage`. Lists of points and bonuses are array columns, because they are always read and saved whole.

### Why a change log, and not an event history

With event sourcing, the log of changes would be the main record and everything else would be built from it. It would allow viewing any past state, but makes every query and database change harder.

We store the current results and write a log entry beside them. The log answers who changed what. It does not drive the system, so an error in an entry can never produce wrong standings.

**Reconsider when** viewers need to see the standings as they were published at a given moment.

## Saving changes

Every service that changes a race follows the same steps in one transaction:

1. Lock the race row with `SELECT … FOR UPDATE`.
2. Check that the action is allowed in the current progress and result status.
3. Validate the input against the start list and earlier stages.
4. Save, then recalculate if the change can affect standings.
5. Write the log entry and raise the race version.

**Repeated saves.** If a save matches what is already stored, the service reports success and changes nothing, even when the version sent is old. A browser can therefore safely retry after losing the answer, without a false conflict warning.

**Changes that affect several races.** Polling works only if the version rises whenever public content changes, including content shared between races:

| Change                                                                      | Versions raised                                                  |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| A team or rider is edited, anonymised or deleted                            | Every race they are entered in                                   |
| A race in a series is deleted                                               | Every other race in the series                                   |
| A race in a series is published or renamed, or its dates or progress change | Every race in the series, because their pages link to each other |
| A race joins or leaves a series                                             | That race, and every race in the series                          |
| A series is renamed or deleted                                              | Every race in the series                                         |

These services lock the races in order of their id, so two of them cannot block each other.

**Setup changes run one at a time.** They also check things that no single race owns, such as whether a name is free, so they first take a PostgreSQL advisory lock. Setup is rare and quick, so nobody notices the wait. Saving results does not need this lock.

**Organiser changes count too.** Cancelling a stage, changing its points or bonuses, or changing the date of birth of a rider or the age limit of the youth classification, triggers the same recalculation.

### Why one version per result set

Two protections work together. The lock prevents two saves from mixing, and the version detects a save based on old data.

The version covers the whole result set, because a commissaire confirms it as a whole. As a result, a commissaire entering a sprint is warned if a colleague has just saved a climb, even though the two do not clash. A version per section would avoid this, but confirming would then have to compare several versions.

Race setup has no such check, and the last save wins. Setup is slower work, usually done by one person, and the change log shows what was replaced.

**Reconsider when** several commissaires regularly record the same stage together.

## Calculation

The domain package has one entry point. It takes the stages, start list and results of a race, and returns every set of standings:

```python
def calculate_standings(race: RaceData) -> list[Standings]: ...
```

It makes one pass over the stages in order and skips those that do not count:

1. Add the stage's times, bonuses, points, penalties and tie-breaking values to each rider's running totals.
2. Remove riders who left the race on this stage.
3. Sort the general classification first, because points and mountains use it to break ties.
4. Derive the youth classification by filtering the general one, then the points and mountains classifications.
5. Compare each rank with the previous counted stage to get movement.
6. Work out the status from all stages so far.

If every tie-breaking rule is equal, the lower start number comes first. This keeps the order repeatable (INT-2).

**Everything is recalculated**, not only the affected part. A full-size race has at most 84 standings (21 stages, 4 classifications), so the simple approach stays well below the 1-second target (PRF-1). It took about 0.1 seconds in December 2026, and a timed test checks the limit.

### Why standings are stored

Stored standings are a disposable copy. They are never edited and can be rebuilt from results at any time.

| Option                                          | Benefit                                      | Problem                                                                                                   |
| ----------------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Recalculate everything on save and store it** | One simple path for every change, fast reads | Saving does more work                                                                                     |
| Calculate on every read                         | Nothing to keep in step                      | The same work is repeated for each viewer                                                                 |
| Update only the affected standings              | Least work per save                          | Corrections, cancelled stages and disqualifications each need special handling, where mistakes are likely |
| Calculate in SQL views                          | No Python code for it                        | Tie-breaking is hard to express and to test                                                               |

The ranking is stored as JSON rather than one row per rider. It is always read whole, and a full tour would otherwise need up to about 15,000 rows (84 standings of 180 riders), replaced on each save. The cost is that questions such as "every race this rider led" cannot be answered with a simple query.

**Reconsider when** the timed test misses its target, or statistics across races become a feature.

## Reading data and live updates

- **Live updates.** Until a race is over, and while the page is visible, the fan app asks for the race version every 5 seconds. Upcoming races are included, so an open page notices the start. If the number changed, only the page's data is reloaded, which keeps filters and scroll position (UI-6). A hidden page does not poll, and checks at once when it is shown again. If requests fail, or the newer data cannot be loaded, the page keeps its last data and tries again on the next poll. Once it has not been sure for 10 seconds that its data is current, the delay PRF-2 allows, it shows how old the data is (UI-7).
- **One snapshot per answer.** Public reads use a read-only transaction at the `REPEATABLE READ` level. With PostgreSQL's default level, a save between two queries could combine old results with new standings, which INT-1 forbids.
- **Every public race answer contains the version it was built from.** The page compares that number, not the time of its last request, with the polled version. It therefore cannot miss a change made while it was loading. If a page combines several answers with different versions, it loads them again.
- **Age is counted on the first day of the race.** Otherwise a birthday would change a page without changing the race version.
- **The list of races has no version.** It is loaded each time it is opened, with the leader or winner of each race from the stored standings.

### Why polling

| Option                  | Delay                      | Cost                                                                                    |
| ----------------------- | -------------------------- | --------------------------------------------------------------------------------------- |
| **Poll the version**    | Up to the polling interval | Constant small requests, even when nothing changes                                      |
| Poll the full page data | Same                       | Simplest, but sends the whole page every time                                           |
| Server-sent events      | Almost none                | One open connection per viewer, plus reconnecting and a way to notify every API process |
| WebSockets              | Almost none                | The same, and two-way messages that viewers do not need                                 |

Results arrive a few times per stage, not every second, so a short delay is hardly noticeable. Polling also recovers by itself: after a lost connection, the next request simply works.

**Reconsider when** live positions are added, or the polling traffic costs more than open connections. [Scaling](./3-scaling.md#from-polling-to-server-sent-events) describes the change.

## API

JSON over HTTP, in two separate parts:

| Part           | Address       | Rules                                                                                               |
| -------------- | ------------- | --------------------------------------------------------------------------------------------------- |
| Public         | `/api/public` | Read-only. Ignores sessions and never returns drafts, so every viewer gets the same answer          |
| Administration | `/api/admin`  | Requires a session for everything except signing in, and checks the role and the access to the race |

This makes drafts hard to leak (SEC-2) and public answers easy to cache (PRF-6).

### Public addresses

| Method and address                                   | Purpose                                                               |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| `GET /races`, `GET /races/{race}`                    | List of races, race overview                                          |
| `GET /races/{race}/stages/{n}`                       | Stage details and results                                             |
| `GET /races/{race}/stages/{n}/standings/{kind}`      | A classification after a stage. Empty if the stage does not count yet |
| `GET /races/{race}/riders/{rider}`, `…/teams/{team}` | Rider and team pages                                                  |
| `GET /races/{race}/version`                          | Small answer used for polling                                         |

- **Drafts are left out in the queries themselves**, also where races link to others of their series.
- **The list of races** starts with those in progress, then shows upcoming ones and those that are over.
- **Each answer includes everything its page needs**, so a page makes one request, plus one for each new version.

### Administration addresses

| Method and address                                                                         | Who           | Purpose                                                                                            |
| ------------------------------------------------------------------------------------------ | ------------- | -------------------------------------------------------------------------------------------------- |
| `POST /session`, `GET /session`, `DELETE /session`                                         | Anyone        | Sign in, see who is signed in, sign out                                                            |
| `PUT /session/password`                                                                    | All roles     | Change one's own password                                                                          |
| `GET` on races, stages and results                                                         | All roles     | Data for editing. Commissaires do not see drafts                                                   |
| `POST /races`, `PATCH /races/{race}`                                                       | Organiser     | Create a draft, change its details                                                                 |
| `POST /races/{race}/stages`, `PUT` and `DELETE /stages/{id}`                               | Organiser     | Stages, each with its sprints and climbs                                                           |
| `PUT /races/{race}/start-list`                                                             | Organiser     | Replace the teams, riders and start numbers                                                        |
| `GET` and `POST /teams` and `/riders`, `PUT` and `DELETE /teams/{id}`, `/riders/{id}`      | Organiser     | Teams and riders, shared by all races. Deleting one with results in a published race anonymises it |
| `DELETE /races/{race}`                                                                     | Organiser     | Delete a race, optionally with its teams and riders that are in no other race                      |
| `GET /scoring-defaults`                                                                    | Organiser     | Usual points and bonuses, for filling in new stages                                                |
| `POST /races/{race}/publish`, `finish`, `cancel`, `…/stages/{n}/start`, `finish`, `cancel` | Organiser     | Publication and progress                                                                           |
| `PUT …/stages/{n}/results/{section}`                                                       | Commissaire   | Replace one section: finish, withdrawals, a sprint or climb, or penalties                          |
| `POST …/stages/{n}/results/confirm`                                                        | Commissaire   | Make results official                                                                              |
| `POST …/stages/{n}/simulation`                                                             | Commissaire   | Start the simulation. Only for demo accounts, and repeating it while it runs changes nothing       |
| `GET` and `POST /series`, `PATCH` and `DELETE /series/{id}`                                | Organiser     | Race series. A race is linked or unlinked with `PATCH /races/{race}`                               |
| `GET` and `POST /users`                                                                    | Organiser     | Accounts. Organisers see and add only commissaires                                                 |
| `PATCH /users/{id}`, `PUT /users/{id}/password`                                            | Administrator | Rename, deactivate or reactivate, and reset the password                                           |
| `PUT /races/{race}/commissaires`                                                           | Organiser     | Choose the commissaires of a race                                                                  |
| `PUT /races/{race}/owner`                                                                  | Administrator | Hand a race over to another organiser                                                              |
| `GET /races/{race}/changes`, `GET /changes`                                                | All roles     | Change log of a race, or of everything the user may see                                            |

- **The administrator can use every address.** The table names the least powerful role that can.
- **Access to a race is checked in one place**, when a service loads it by its slug (SEC-14). A race that belongs to others returns 404, like a missing one.
- **Teams, riders and series say whether the user may change them** (`canChange`). It is false when a race of another organiser uses them.
- **Setup changes answer with the whole race**, so the app always shows the saved state, including what is still missing before publishing.
- **Lists say what deleting would do.** Each team and rider in a list says whether it is on the start list of a published race, so the delete confirmation can state the effect before anything changes.
- **Deleting several items sends one request for each.** Each is its own transaction and log entry, and the app reports any that failed.
- **Setup uses the id of a stage, not its number.** Numbers follow from start times and can change. Repeating "delete stage 3" would otherwise delete the next stage too.
- **Saves replace a whole section.** Sending the same save twice gives the same result, and the form matches the request.
- **Actions with consequences have their own address**, such as publishing or confirming, so permissions and log entries stay clear.
- **Confirming also sends the version**, so a commissaire can only confirm the results they are looking at.
- **Changes add first and remove later.** A new release still accepts and answers requests from pages of the previous one, see [Deployment](./3-deployment.md#pages-that-are-already-open).
- **A draft returns 404**, as for a missing race, in the public part and to commissaires.

### Message format

Times are whole seconds, moments are UTC in ISO 8601, and riders are identified by start number within a race. Formatting is left to the applications.

### Saving results

`PUT /api/admin/races/tour-of-example-2026/stages/3/results/finish`, using stage 3 of the [worked example](./2-domain-modelling.md#worked-example):

```json
{
  "version": 4,
  "outcomes": [
    {
      "startNumber": 11,
      "outcome": "finished",
      "position": 1,
      "recordedTime": 18000,
      "awardedTime": 18000
    },
    {
      "startNumber": 21,
      "outcome": "finished",
      "position": 2,
      "recordedTime": 18000,
      "awardedTime": 18000
    },
    {
      "startNumber": 31,
      "outcome": "finished",
      "position": 3,
      "recordedTime": 18005,
      "awardedTime": 18005
    },
    {
      "startNumber": 51,
      "outcome": "finished",
      "position": 4,
      "recordedTime": 18060,
      "awardedTime": 18060
    },
    { "startNumber": 41, "outcome": "abandoned" }
  ]
}
```

The answer contains the saved result set with its new version and status. Version 0 means that nothing has been recorded yet. `GET …/stages/{n}/results` returns the same, including the riders who are still in the race before the stage.

| Section         | Contains                                                        |
| --------------- | --------------------------------------------------------------- |
| `withdrawals`   | Non-starters and abandons during the stage                      |
| `location-{id}` | The order at one sprint or climb                                |
| `finish`        | An outcome for every rider who was in the race before the stage |
| `penalties`     | All penalties of the stage                                      |

The finish takes over any withdrawals saved earlier. From then on, withdrawals are changed through the finish, so each outcome is stored in only one place.

### Errors

All errors have one format, so forms can show them in place (UI-11):

```json
{
  "code": "invalid_input",
  "message": "Some values need attention.",
  "fields": [
    {
      "path": "outcomes.3.startNumber",
      "message": "Number 51 is already used in position 2."
    }
  ]
}
```

| Code                     | HTTP | Meaning                                                                              | What the app does                                                                                                                    |
| ------------------------ | ---- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `invalid_input`          | 422  | One or more fields are wrong                                                         | Shows each message next to its field                                                                                                 |
| `version_conflict`       | 409  | Someone else changed the results                                                     | Keeps the entered data and offers to load the saved results                                                                          |
| `wrong_status`           | 409  | Not possible now, such as confirming a stage in progress                             | Explains why and reloads the status                                                                                                  |
| `not_signed_in`          | 401  | No session, or it has expired                                                        | Opens the sign-in page, then returns. During work, a sign-in dialog, after which the request is sent again, so nothing typed is lost |
| `wrong_credentials`      | 401  | The username or password is wrong                                                    | Shows the message                                                                                                                    |
| `too_many_attempts`      | 429  | Five failed sign-ins within five minutes, with the same username and network address | Shows the message                                                                                                                    |
| `forbidden`              | 403  | The role does not allow this action, or the request came from another site           | Shows the message                                                                                                                    |
| `password_change_needed` | 403  | The user has not chosen their own password yet                                       | Shows the message. The app opens the page for choosing one before it gets this far                                                   |
| `not_found`              | 404  | Missing, or hidden as a draft                                                        | Shows the "not found" page                                                                                                           |
| `unexpected_error`       | 500  | A fault in the API                                                                   | Says that nothing was saved, and offers to try again                                                                                 |

## Security

| Topic             | Approach                                                                                                                                                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in           | A random session token in an `HttpOnly`, `SameSite=Lax` cookie, sent only to `/api/admin`. Only its hash is stored, and signing out deletes the session                                                                                              |
| Passwords         | Hashed with scrypt, which is part of Python's standard library. At least 12 characters. One that someone else set works only for choosing a new one, and changing a password ends all other sessions (SEC-15)                                        |
| Repeated sign-ins | After five failures in five minutes, the same username and network address must wait. The count is in the database, so it applies to all copies of the API together (SEC-8). Counting the address too prevents others from locking a commissaire out |
| Permissions       | The role, and the access to the race (SEC-14), are checked in the API on every administration request, never only in the app                                                                                                                         |
| Forged requests   | The API rejects changes whose `Origin` header is not our own address                                                                                                                                                                                 |
| Injected content  | React escapes text, queries use parameters, and a content security policy limits scripts                                                                                                                                                             |
| Private data      | Public responses have their own types, which contain age but not date of birth (PRV-1)                                                                                                                                                               |

The session cookie is marked `Secure` when the site runs on HTTPS. The local demo uses plain HTTP.

### Container permissions

No application runs as root (SEC-13):

| Container             | User in production | User in development                                           |
| --------------------- | ------------------ | ------------------------------------------------------------- |
| `gateway`             | `app`              | `app`                                                         |
| `fan`, `admin`, `api` | `app`              | The developer's, so files changed by the tools belong to them |
| `database`            | `postgres`         | `postgres`                                                    |

- **Extra permissions are removed.** Both Compose files drop all Linux capabilities and block gaining new ones, for every container except the database.
- **The database image starts as root** to prepare its data folder, then switches to `postgres` before it accepts connections.
- **A new container follows the same rules**: a `USER` line in its Dockerfile, and `<<: *restricted` in both Compose files.

### Why sessions are stored in the database

A signed token (JWT) needs no database query, but stays valid until it expires. A stored session can be ended at once.

### Why the origin check is enough

The usual protection is a secret token in every form. Here the administration app sends only JSON from the same address, so the `SameSite` cookie and the `Origin` check are enough, with nothing to store or renew.

Scripts and other tools must send the same header. They should eventually get their own access keys instead of a user's session.

**Reconsider when** the administration app moves to a different site, or other systems need access.

### Why scrypt

Argon2 is often the first recommendation today, but it would add a dependency.

## Frontend applications

The code has three parts. The two applications are separate packages, and `shared` is source code that each of them compiles with its own packages:

```text
frontend/
  fan/      public pages
  admin/    sign-in, setup, result entry, change log
  shared/   API types, formatting of times and dates
```

Inside each application, components are sorted into [atoms, components, sections, layouts and pages](./4-typescript-conventions.md#groups-of-components). Pages and layouts are named after their addresses, like the `pages` folder of Next.js.

|                | Fan app                  | Administration app                      |
| -------------- | ------------------------ | --------------------------------------- |
| Users          | Anyone, often on a phone | Organisers, commissaires, administrator |
| Address        | `/`                      | `/admin`                                |
| Search engines | Can index it             | Excluded (SEO-5)                        |
| Data           | Read-only                | Forms, validation and confirmations     |
| Priority       | Small and fast           | Quick and reliable data entry           |

- **One administration app serves all roles** and shows only the actions each can take. Separate ones would duplicate the race and stage screens.
- **Fans never download administration code** (PRF-5).
- **`shared` stays small.** It holds only logic, so that a time or gap never reads differently in the two applications. Each application has its own components, styles and texts. They serve different people and look different, and a change for fans must not break result entry. The price is a little repeated code.
- **Readable addresses** from the start, such as `/races/tour-of-example-2026/stages/4`, each with its own page title (SEO-1, SEO-2).
- **Each fan page has its own description** for search results. Like the title, React adds it in the browser, so it is not in the first response until pages are [pre-rendered](#later-step-pre-rendered-fan-pages) (SEO-6). It contains facts that rarely change, not results, because search engines keep it for days.
- **`robots.txt` blocks nothing.** Fan pages load their content from `/api`, so search engines need it too. `/admin` is excluded by its `noindex` header (SEO-5), which search engines see only if they may request the page.
- **The administration workspace** has a tree of entity types, a list of the chosen type, and the form of the chosen item, described in the [design system](./3-design-system.md). Lists are loaded whole and sorted and filtered in the browser. The filter and sort order are in the address, and changing them does not load the list again. They show only the visible rows, each of a fixed height, so a list of tens of thousands of riders stays fast. **Reconsider when** a list no longer loads quickly: the API would then page, sort and filter it.
- **Forms of the administration app** open from the record their list already loaded, so the API has no endpoint for one team, rider, series or user. Each form saves as a whole through its route's action, and a new item then opens at its own address. Fields are checked in the browser first, so most messages appear before anything is sent; the API checks everything again. Organisers and commissaires load only what their role may change: the lists of teams, riders, series and users are not requested for a commissaire.
- **Local times.** The browser shows start times in the viewer's time zone, with the zone named (UI-4).
- **Development.** Each part has a development server in Docker that reloads when its code changes, and can be started alone. The gateway, the API and a separate development database start with either application, so addresses are the same as in production. Each Dockerfile builds both versions from the same lock file. The development version also contains the tools for checks. The commands are in the [README](../README.md#develop).

## Later step: pre-rendered fan pages

Without this step, fan pages are empty until JavaScript runs. Google can still index them, but more slowly and less reliably, and link previews cannot describe a specific page. This step meets SEO-3, SEO-4 and SEO-6. It is a _Should_, built last.

### How it works

```mermaid
flowchart LR
    R[Renderer<br/>Node.js and React] -- reads public JSON --> A[API]
    R -- writes --> H[HTML files]
    B[Browser] --> G[Gateway]
    G --> H
    G -- "/api" --> A
```

1. A small background container runs the same React fan app and saves each page as an HTML file, with its title, link preview and data built in.
2. Pages are rendered again when a published race changes its setup, when a finish is recorded, and when results are confirmed or corrected. Sprints and climbs during a stage do not trigger it. Deleting a race removes its files, and anonymising a rider or team renders their races again.
3. The fan container serves the files. In the browser, React takes over and polls for live data as before.
4. An address without a file returns 404 together with the normal app. A newly published race therefore still opens during the seconds before its files are ready.

The cost is one rendering per change, not per visitor, and no visitor request reaches Node.js. The renderer uses only the public API, so it cannot see drafts. If it stops, existing pages keep working and still load fresh data.

### What the fan app does now to allow it

- Data loading is separate from components.
- Nothing uses browser-only features while a page first renders. Start times first appear in UTC, then change to local time.

This setup has not been tried, so it starts with a prototype of one page. An automated test should then render every page type.

### Alternatives rejected

| Alternative                                       | Reason                                              |
| ------------------------------------------------- | --------------------------------------------------- |
| Render pages on a Node.js server for each request | Higher cost, and every visit depends on that server |
| Render pages with Python templates                | Pages would be built twice, in Python and in React  |
| Build all pages only at deployment                | Races and results change after deployment           |

## Startup, seed data and simulation

1. The database starts and reports that it is ready.
2. The `migrate` container updates the database schema, adds seed data in demo mode if it has not been added before (OPS-1), and stops. It uses the same image as the API.
3. The API starts once `migrate` has succeeded.
4. The gateway starts once the API and both applications are healthy.

**Migrations do not run inside the API**, because several copies of it would start them at the same time. A deployment also needs them to finish before the new release starts. How to write them is in the [Python conventions](./4-python-conventions.md#migrations).

**Seed data** is created through the services, so its standings and change log are real. Dates are relative to the day of the first start, so the tour is always in progress when a reviewer opens it. [Seed data](./4-seed-data.md) describes the races.

**The simulation** plans all its steps in the database when the demo commissaire or administrator starts it. The results come from the same generator as the seed data, and sprints and climbs are spread over two minutes by their distance. The finish is validated before the start, so a stage that could not be recorded is refused at once.

A small loop in the API, which runs only in demo mode, looks every second for a step that is due and carries it out through the same services a commissaire uses. A restart therefore continues where it stopped. Each step expects the version of the results that the previous step left. If someone edited the stage, or the step is no longer allowed, the remaining steps are dropped, the results stay as they are, and the change log says why.

### Why the simulation runs inside the API

A separate worker container would be cleaner, but adds a service to start and monitor for a demo feature. Inside the API, the simulation uses the services directly.

Several copies of the API can run at once (OPS-10). Each one therefore claims the race of a step with `SELECT … FOR UPDATE SKIP LOCKED` and marks the step as done in the same transaction as its results, so only one can carry it out. It locks the race and not the step, because every service locks the race first, and one fixed order means that two of them cannot block each other. If a commissaire is saving at that moment, the step waits for the next second. The cost is this extra care, and that a slow simulation step uses the API's own processor time.

**Reconsider when** other background work is added. A separate worker would then be worth its cost.

## Testing

| What                                          | How                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classifications, gaps, ties, movement, status | Unit tests without a database, including the [worked example](./2-domain-modelling.md#worked-example) and every [edge case](./2-domain-modelling.md#edge-cases) |
| Saving, correcting, conflicts, change log     | API tests against a real PostgreSQL                                                                                                                             |
| Permissions and drafts                        | API tests that try every change without an account and with the wrong role, and that users of other races get "not found"                                       |
| Speed of recalculation                        | A timed test with 21 stages and 180 riders                                                                                                                      |
| Time and gap formatting, result entry form    | Vitest                                                                                                                                                          |
| Main flow from setup to fan page              | Checked in Chrome, at 360 px and with only the keyboard                                                                                                         |
