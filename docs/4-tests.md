# Tests

Automated tests go where a mistake would cost the most: classifications, time gaps and saving results. This document describes which tests exist and where to find them. The testing strategy is in [Architecture](./3-architecture.md#testing), and the rules for writing tests are in the [Python](./4-python-conventions.md#tests) and [TypeScript](./4-typescript-conventions.md#tests) conventions.

## Run them

| Part           | Script                  | Runs                                                             |
| -------------- | ----------------------- | ---------------------------------------------------------------- |
| API            | `scripts/test-api.sh`   | pytest, with a real PostgreSQL                                   |
| Administration | `scripts/test-admin.sh` | Vitest, for `frontend/admin`, and also `shared` and `buildTools` |
| Public pages   | `scripts/test-fan.sh`   | Vitest, for `frontend/fan`, and also `shared` and `buildTools`   |

They need only Docker. The commands behind the scripts, and how to run only some of the tests, are in the [README](../README.md#lint-and-test).

## API

The tests are in `backend/tests`, in folders that follow those of the app.

| Folder or file                                          | What it proves                                                                                                                                  |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/test_standings.py`                              | Points, bonuses, penalties, ties, movement, status, cancelled stages, and riders who leave the race                                             |
| `domain/test_worked_example.py`                         | The general classification of the [worked example](./2-domain-modelling.md#worked-example) after stages 2 and 3, with the same riders and times |
| `domain/test_validation.py`, `test_setup.py`            | Impossible results and mistakes in the setup are found                                                                                          |
| `domain/test_corrections.py`                            | What a correction does to the status and to later stages                                                                                        |
| `domain/test_recalculation_speed.py`                    | 21 stages with 180 riders are recalculated within 1 second (PRF-1)                                                                              |
| `domain/test_imports.py`                                | The domain uses only itself and the standard library                                                                                            |
| `routes/test_admin_results.py`                          | Saving, confirming and correcting results, conflicting and repeated saves, and the change log                                                   |
| `routes/test_admin_setup.py`                            | Setting up, publishing and running a race, and how changes to the setup reach the standings                                                     |
| `routes/test_admin_deletion.py`                         | What deleting removes, what becomes anonymous, and that places stay the same                                                                    |
| `routes/test_admin_simulation.py`                       | A simulated stage from start to provisional results, steps that wait, several copies of the API, and stopping after an edit                     |
| `routes/test_admin_session.py`                          | Signing in and out, expired sessions, blocked attempts, changing passwords, and requests from other sites                                       |
| `routes/test_admin_users.py`                            | Adding, deactivating and resetting users, who can see and change which race, and what organisers share                                          |
| `routes/test_public.py`                                 | The answers fans get, without drafts or dates of birth                                                                                          |
| `seed`                                                  | The seed data is consistent and shows every state of a race                                                                                     |
| `services`                                              | Password hashes, and readable, unique page addresses                                                                                            |
| `test_migrations.py`, `test_openapi.py`                 | The database schema matches the models, and the committed API description matches the API                                                       |
| `test_prepare.py`, `test_settings.py`, `test_health.py` | Startup: repeated preparation, missing settings, no demo accounts or default password outside demo mode, and the health check                   |

- **The domain tests need no database.** Small functions in `domain/builders.py` build the races, so a test shows only what matters to its rule.
- **The API tests use a real PostgreSQL.** The database `races_test` is created again for each run by the real migrations, and emptied before each test that uses it. Development data is never touched.
- **Permission tests read the list of addresses from the API itself**, so a new address is checked without anyone adding it to a test.

## Frontend

A test file is next to the code it tests. Only logic is tested, in plain functions and reducers, without a browser.

| Where            | What is tested                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin/src`      | Reading typed times and gaps, entry of finishes, sprints, climbs, penalties and withdrawals, start lists, stage forms, deletion, the change log, when a stage can be simulated, lists, what each role may do, choosing commissaires, requests to the API, expired sessions and new releases |
| `fan/src`        | Ranking rows with times, gaps and movement, labels, page descriptions, and how open pages notice new results                                                                                                                                                                                |
| `shared`         | Formatting of race times, gaps and dates, and joining of class names                                                                                                                                                                                                                        |
| `buildTools`     | The rules for component names and one component per file                                                                                                                                                                                                                                    |
| `styles` in both | The contrast of text and background colours (ACC-4)                                                                                                                                                                                                                                         |

## Not covered by automated tests

- **Complete screens** and the main flow from setup to fan page. They are checked in Chrome, because no simulated browser is installed.
- **Lighthouse for the fan pages.** Left out for lack of time, so the [page targets](./2-core-requirements.md#performance) (PRF-4) are not measured automatically.
- **Safari, Firefox and other browsers.** Left out for lack of time. Screens are checked only in Chrome, so support for the other browsers in OPS-6 is not confirmed.
- **Load with many viewers.** Scaling is [design only](./3-scaling.md).
- **Runs on every change.** Tests are started by hand. The automatic checks in [Deployment](./3-deployment.md) are a design and not set up yet.
