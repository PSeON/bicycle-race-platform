# Architecture

This document adds the detail needed to build the system: code layout, table keys, transaction rules, the calculation and the shape of API messages. Components, the list of API addresses and the overall data flow are in [Technical design](./3-tech-design.md). Fields and racing rules are in [Domain modelling](./2-3-domain-modelling.md).

**Status: proposed.** So far only the project setup is built.

## Code layout

```text
backend/
  app/
    routes/       public and administration, kept in separate modules
    services/     setup, progress, results, simulation
    domain/       calculation, validation, status rules
    data/         models and queries
    seed/         invented races, teams and riders
  migrations/
  tests/
  lint.py         fixes, formats and checks the code of the backend
frontend/
  fan/            package, image and web server configuration
  admin/          the same for administration
  shared/         source code used by both
  buildTools/     build check for component names, lint rules
gateway/          Caddy configuration and image, without application files
scripts/          shortcuts for the development commands in the README
tools/apiTypes/   separate package that generates API types
docker-compose.yml       production
docker-compose.dev.yml   development servers
```

Dependencies point one way: routes → services → domain and data. A test checks that `domain` imports nothing from the other packages.

## Container permissions

No application runs as root (SEC-13):

| Container             | User in production | User in development                                           |
| --------------------- | ------------------ | ------------------------------------------------------------- |
| `gateway`             | `app`              | `app`                                                         |
| `fan`, `admin`, `api` | `app`              | The developer's, so files changed by the tools belong to them |
| `database`            | `postgres`         | `postgres`                                                    |

- **Extra permissions are removed.** Both Compose files drop all Linux capabilities and block gaining new ones, for every container except the database.
- **The database image starts as root** to prepare its data folder, then switches to `postgres` before it accepts connections.
- **A new container follows the same rules**: a `USER` line in its Dockerfile, and `<<: *restricted` in both Compose files.

## Tables

Each model in the domain document becomes one table, except `Place`, whose city and country are columns of `stage`. Lists of points and bonuses are array columns, because they are always read and saved whole.

This table lists only keys and rules that the fields do not make obvious.

| Table              | Unique                                    | Other rules                                                                  |
| ------------------ | ----------------------------------------- | ---------------------------------------------------------------------------- |
| `race`             | `slug`                                    | Deleting its series clears the link                                          |
| `team`, `rider`    | `slug`                                    |                                                                              |
| `stage`            | race + number                             |                                                                              |
| `scoring_location` | stage, for rows of kind "finish"          | Distance is not negative                                                     |
| `team_entry`       | race + team                               |                                                                              |
| `start_list_entry` | race + rider, race + start number         | Has its own `race_id`, see below                                             |
| `result_set`       | stage                                     |                                                                              |
| `stage_outcome`    | result set + rider, result set + position | Position and awarded time are present exactly when the outcome is "finished" |
| `passage`          | location + rider, location + place        |                                                                              |
| `penalty`          | -                                         | A rider can have several. Amount is above zero, reason is not empty          |
| `standings`        | stage + classification                    |                                                                              |
| `change_log_entry` | -                                         | Indexed by race and time. No code updates or deletes rows                    |
| `session`          | token hash                                | Deleted with its user                                                        |
| `simulation_step`  | stage + order                             | Indexed by due time, for steps not yet done                                  |

- **`start_list_entry` repeats the race** already known through its team entry. Without it, the database could not check that a rider or number is unique across teams. A combined foreign key to `team_entry` (id and race) keeps the two equal.
- **Some rules need several tables**, so services check them: a published race has a stage and a start list, every stage has a finish, and a result refers only to riders of the same race.

## Changing data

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
| A team or rider is edited                                                   | Every race they are entered in                                   |
| A race in a series is published or renamed, or its dates or progress change | Every race in the series, because their pages link to each other |
| A race joins or leaves a series                                             | That race, and every race in the series                          |
| A series is renamed or deleted                                              | Every race in the series                                         |

These services lock the races in order of their id, so two of them cannot block each other.

## Reading data

- **One snapshot per answer.** Public reads use a read-only transaction at the `REPEATABLE READ` level. With PostgreSQL's default level, a save between two queries could combine old results with new standings, which INT-1 forbids.
- **Every public race answer contains the version it was built from.** The page compares that number, not the time of its last request, with the polled version. It therefore cannot miss a change made while it was loading. If a page combines several answers with different versions, it loads them again.
- **Age is counted on the first day of the race.** Otherwise a birthday would change a page without changing the race version.
- **The list of races has no version.** It is loaded each time it is opened.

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

## API messages

Times are whole seconds, moments are UTC in ISO 8601, and riders are identified by start number within a race. Formatting is left to the applications.

### Saving results

`PUT /api/admin/races/tour-of-example-2026/stages/3/results/finish`, using stage 3 of the [worked example](./2-3-domain-modelling.md#worked-example):

```json
{
  "version": 4,
  "outcomes": [
    { "startNumber": 11, "outcome": "finished", "position": 1, "recordedTime": 18000, "awardedTime": 18000 },
    { "startNumber": 21, "outcome": "finished", "position": 2, "recordedTime": 18000, "awardedTime": 18000 },
    { "startNumber": 31, "outcome": "finished", "position": 3, "recordedTime": 18005, "awardedTime": 18005 },
    { "startNumber": 51, "outcome": "finished", "position": 4, "recordedTime": 18060, "awardedTime": 18060 },
    { "startNumber": 41, "outcome": "abandoned" }
  ]
}
```

The answer contains the saved result set with its new version and status. Version 0 means that nothing has been recorded yet.

| Section         | Contains                                                        |
| --------------- | --------------------------------------------------------------- |
| `withdrawals`   | Non-starters and abandons during the stage                      |
| `location-{id}` | The order at one sprint or climb                                |
| `finish`        | An outcome for every rider who was in the race before the stage |
| `penalties`     | All penalties of the stage                                      |

The finish takes over any withdrawals saved earlier. From then on, withdrawals are changed through the finish, so each outcome is stored in only one place.

### Errors

```json
{
  "code": "invalid_input",
  "message": "Some results need attention.",
  "fields": [
    { "path": "outcomes.3.startNumber", "message": "Number 51 is already used in position 2." }
  ]
}
```

| Code               | HTTP | Meaning                                                  | What the app does                                           |
| ------------------ | ---- | -------------------------------------------------------- | ----------------------------------------------------------- |
| `invalid_input`    | 422  | One or more fields are wrong                             | Shows each message next to its field                        |
| `version_conflict` | 409  | Someone else changed the results                         | Keeps the entered data and offers to load the saved results |
| `wrong_status`     | 409  | Not possible now, such as confirming a stage in progress | Explains why and reloads the status                         |
| `not_signed_in`    | 401  | No session, or it has expired                            | Opens sign-in, then returns to the page                     |
| `forbidden`        | 403  | The role does not allow this action                      | Shows the message                                           |
| `not_found`        | 404  | Missing, or hidden as a draft                            | Shows the "not found" page                                  |

### Race series

Linking a race to a series needs addresses that the overview does not list, all for organisers: `GET` and `POST /series`, and `PATCH` and `DELETE /series/{id}`. A race is linked or unlinked with `PATCH /races/{race}`.
