# Technical design

This document describes how the platform is built and why. It is the overview: further documents go deeper into [architecture](./3-1-architecture.md), [decisions](./3-2-decisions.md), [scaling](./3-3-scaling.md) and [deployment](./3-4-deployment.md).

It implements the [Features](./2-2-features.md), [Domain modelling](./2-3-domain-modelling.md) and [User flows](./2-4-user-flows.md), which take precedence if they disagree. Codes such as INT-1 refer to [Core design requirements](./2-core-requirements.md).

**Status: accepted.** So far only the project setup is built, and no figure here has been measured.

## Summary

- **Five containers:** a gateway, the two applications, a Python API and a PostgreSQL database.
- **Two React applications:** one for fans and one for administration. Both are single-page applications (SPAs), served as static files. Each has its own packages and image, so it can be built and deployed alone.
- **Python provides only JSON, React creates all HTML.** The API owns every rule, and the applications display data and pass on what users enter.
- **Classifications are a pure calculation** in plain Python, with no database or web code, so they are easy to test.
- **One transaction per change** saves the results, the new standings and the change log entry together.
- **Pages poll for a version number** and reload their data only when it changes.
- **Pre-rendered fan pages are a later step**, designed for now and built last if time allows.

## What shaped the design

| Need                                          | Effect on the design                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| Correct results come first                    | Isolated and heavily tested calculation, one transaction per change      |
| Python backend and React frontend             | A JSON API and SPAs, the simplest way to combine the two                 |
| Fans and officials need different things      | Two applications and two parts of the API                                |
| Low cost of serving many fans                 | Static files, with no page rendering per visitor                         |
| Viewers see changes within 10 seconds (PRF-2) | Polling is enough, so no permanent connections                           |
| One `docker compose up`, no manual steps      | Simple containers, automatic migrations and seed data                    |
| Two days                                      | Widely used tools, one backend service, no message queue or cache server |

## Components

```mermaid
flowchart LR
    B[Browser] --> G[Gateway<br/>Caddy]
    G -- "/" --> FA[Fan app<br/>Caddy, static files]
    G -- "/admin" --> AD[Administration app<br/>Caddy, static files]
    G -- "/api" --> A[API<br/>FastAPI]
    A --> D[(PostgreSQL)]
    A -.- S[Simulation loop<br/>inside the API]
```

| Component          | Responsible for                                                      | Not responsible for                                |
| ------------------ | -------------------------------------------------------------------- | -------------------------------------------------- |
| Gateway            | The only public port (SEC-7), routing, compression, security headers | Any application logic                              |
| Fan app            | Public pages, formatting times and gaps, live updates                | Anything that needs an account                     |
| Administration app | Sign-in, race setup, result entry, change log                        | Permissions, validation that matters, calculations |
| API                | Rules, permissions, calculations, change log, simulation             | HTML, or how anything looks                        |
| Database           | Storage, unique values, transactions                                 | Calculations                                       |

Each application is built with Node.js inside its own image, which then only serves the finished files. Node.js does not run afterwards.

Everything shares one address, so there is no cross-origin setup. If one application is down, the rest keeps working.

## Technology

| Area        | Choice                                                  | Main reason                                                | Alternative considered                                                                  |
| ----------- | ------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| API         | Python 3.14, FastAPI, Pydantic                          | Validates input and generates API documentation from types | Django: its admin and templates would go unused                                         |
| Database    | PostgreSQL 18                                           | Row locks, strong constraints, JSON columns                | SQLite: one container fewer, but only one writer at a time and a harder path to scaling |
| Data access | SQLAlchemy 2, Alembic, psycopg                          | Mature, with versioned migrations                          | Plain SQL: more code to map rows                                                        |
| Frontend    | TypeScript, React 19, Vite, React Router 8 as a library | Builds to static files, and loads data per page            | Next.js or React Router in framework mode: built around a Node.js server                |
| Styling     | SCSS, readable class names, CSS variables, system fonts | No extra code in the browser, works offline (OPS-3)        | A component library: faster start, but harder to fit dense result tables                |
| Gateway     | Caddy                                                   | Short configuration, and HTTPS later                       | nginx: equally capable, more configuration                                              |
| Tests       | pytest, Vitest                                          | Standard for each language                                 | -                                                                                       |

Python and PostgreSQL are one major version behind the newest, because 3.15 and 19 were released only in October and November 2026. TypeScript types for the API are generated from its OpenAPI description, so the two sides cannot drift apart unnoticed. The build uses the current LTS version of Node.js.

## Backend structure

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

## Data model

Tables follow the [domain model](./2-3-domain-modelling.md) closely. The differences are:

| Table              | Addition                                                                         |
| ------------------ | -------------------------------------------------------------------------------- |
| `race`             | `slug` for its address, and `version`, a number that increases with every change |
| `rider`, `team`    | `slug` for their addresses                                                       |
| `result_set`       | `version`, used to detect conflicting edits (INT-4)                              |
| `standings`        | One row per race, stage and classification, with the ranking as JSON             |
| `change_log_entry` | Old and new values as JSON, and whether the simulation made the change           |
| `user`, `session`  | Password hash, role and session expiry                                           |
| `simulation_step`  | Planned steps, when each is due and whether it is done                           |

- **`standings` is a disposable copy.** It is never edited and can be rebuilt from results at any time. Storing it keeps reads simple and fast.
- **The database enforces what it can:** unique start numbers in a race, one entry per rider in a race, one outcome per rider and stage, and one finish per stage.
- **Slugs do not change after publishing**, so shared links keep working (SEO-1).

## How a change moves through the system

```mermaid
sequenceDiagram
    actor C as Commissaire
    participant A as API
    participant D as Database
    actor F as Fan's page
    C->>A: PUT finish, with the version it was based on
    A->>A: Check session, role and input
    rect rgb(235, 240, 250)
        Note over A,D: One transaction
        A->>D: Lock the race
        A->>D: Check versions and save results
        A->>A: Recalculate from stage 1
        A->>D: Replace standings, add log entry, raise race version
    end
    A-->>C: Saved
    F->>A: Has the version changed?
    A-->>F: Yes
    F->>A: Load this page's data again
```

- **All or nothing.** If any step fails, nothing is saved and viewers keep seeing the previous state (INT-1).
- **One change per race at a time.** The lock makes a second save wait. If it was based on an old version, it is rejected with a warning instead of overwriting.
- **Everything is recalculated**, not only the affected part. A full-size race has at most 84 standings (21 stages, 4 classifications), so the simple approach should stay below the 1-second target (PRF-1). A timed test will check this.
- **Organiser changes count too.** Cancelling a stage, or changing its points or bonuses, triggers the same recalculation.

## API

JSON over HTTP, in two separate parts:

| Part           | Address       | Rules                                                                                      |
| -------------- | ------------- | ------------------------------------------------------------------------------------------ |
| Public         | `/api/public` | Read-only. Ignores sessions and never returns drafts, so every viewer gets the same answer |
| Administration | `/api/admin`  | Requires a session for everything except signing in, and checks the role                   |

This makes drafts hard to leak (SEC-2) and public answers easy to cache (PRF-6).

**Public**

| Method and address                                   | Purpose                        |
| ---------------------------------------------------- | ------------------------------ |
| `GET /races`, `GET /races/{race}`                    | List of races, race overview   |
| `GET /races/{race}/stages/{n}`                       | Stage details and results      |
| `GET /races/{race}/stages/{n}/standings/{kind}`      | A classification after a stage |
| `GET /races/{race}/riders/{rider}`, `…/teams/{team}` | Rider and team pages           |
| `GET /races/{race}/version`                          | Small answer used for polling  |

**Administration**

| Method and address                                                     | Who                | Purpose                                                                   |
| ---------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------- |
| `POST /session`, `DELETE /session`                                     | Anyone, both roles | Sign in, sign out                                                         |
| `GET` on races and stages                                              | Both roles         | Data for editing. Only organisers see drafts                              |
| `POST`, `PATCH`, `PUT` on races, stages, teams and start list          | Organiser          | Setup                                                                     |
| `POST /races/{race}/publish`, `…/stages/{n}/start`, `finish`, `cancel` | Organiser          | Publication and progress                                                  |
| `PUT …/stages/{n}/results/{section}`                                   | Commissaire        | Replace one section: finish, withdrawals, a sprint or climb, or penalties |
| `POST …/stages/{n}/results/confirm`                                    | Commissaire        | Make results official                                                     |
| `POST …/stages/{n}/simulation`                                         | Commissaire        | Start the simulation                                                      |
| `GET /races/{race}/changes`                                            | Both roles         | Change log                                                                |

- **Saves replace a whole section.** Sending the same save twice gives the same result, and the form matches the request.
- **Actions with consequences have their own address**, such as publishing or confirming, so permissions and log entries stay clear.
- **Confirming also sends the version**, so a commissaire can only confirm the results they are looking at.
- **Errors have one format:** a code, a message and a list of fields. This lets forms show errors in place (UI-11). Conflicts return 409, invalid input 422.
- **A draft returns 404**, as for a missing race, in the public part and to commissaires.

## Frontend applications

The code has three parts. The two applications are separate packages, and `shared` is source code that each of them compiles with its own packages:

```text
frontend/
  fan/      public pages
  admin/    sign-in, setup, result entry, change log
  shared/   API types, time formatting, status labels, standings table
```

|                | Fan app                  | Administration app                  |
| -------------- | ------------------------ | ----------------------------------- |
| Users          | Anyone, often on a phone | Organisers and commissaires         |
| Address        | `/`                      | `/admin`                            |
| Search engines | Can index it             | Excluded (SEO-5)                    |
| Data           | Read-only                | Forms, validation and confirmations |
| Priority       | Small and fast           | Quick and reliable data entry       |

- **One administration app serves both roles** and shows only the actions each can take. Two would duplicate the race and stage screens.
- **Fans never download administration code** (PRF-5).
- **`shared` stays small.** It holds what must look the same everywhere (UI-5), and nothing else.
- **Readable addresses** from the start, such as `/races/tour-of-example-2026/stages/4`, each with its own page title (SEO-1, SEO-2).
- **Local times.** The browser shows start times in the viewer's time zone, with the zone named (UI-4).
- **Live updates.** While a race is in progress and the page is visible, the fan app asks for the race version every 5 seconds. If the number changed, only the page's data is reloaded, which keeps filters and scroll position (UI-6). If requests fail, the last data stays, with its age shown (UI-7).
- **Development.** Each part has a development server in Docker that reloads when its code changes, and can be started alone. The gateway, the API and a separate development database start with either application, so addresses are the same as in production. Each Dockerfile builds both versions from the same lock file. The development version also contains the tools for checks. The commands are in the [README](../README.md#develop).

## Later step: pre-rendered fan pages

Without this step, fan pages are empty until JavaScript runs. Google can still index them, but more slowly and less reliably, and link previews cannot describe a specific page. This step meets SEO-3, SEO-4 and SEO-6. It is a _Should_, built last.

**How it works**

```mermaid
flowchart LR
    R[Renderer<br/>Node.js and React] -- reads public JSON --> A[API]
    R -- writes --> H[HTML files]
    B[Browser] --> G[Gateway]
    G --> H
    G -- "/api" --> A
```

1. A small background container runs the same React fan app and saves each page as an HTML file, with its title, link preview and data built in.
2. Pages are rendered again when a published race changes its setup, when a finish is recorded, and when results are confirmed or corrected. Sprints and climbs during a stage do not trigger it.
3. The fan container serves the files. In the browser, React takes over and polls for live data as before.
4. An address without a file returns 404 together with the normal app. A newly published race therefore still opens during the seconds before its files are ready.

The cost is one rendering per change, not per visitor, and no visitor request reaches Node.js. The renderer uses only the public API, so it cannot see drafts. If it stops, existing pages keep working and still load fresh data.

**What the fan app does now to allow it**

- Data loading is separate from components.
- Nothing uses browser-only features while a page first renders. Start times first appear in UTC, then change to local time.

This setup has not been tried, so it starts with a prototype of one page. An automated test should then render every page type.

**Alternatives rejected**

| Alternative                                       | Reason                                              |
| ------------------------------------------------- | --------------------------------------------------- |
| Render pages on a Node.js server for each request | Higher cost, and every visit depends on that server |
| Render pages with Python templates                | Pages would be built twice, in Python and in React  |
| Build all pages only at deployment                | Races and results change after deployment           |

## Security

| Topic            | Approach                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in          | A random session token in an `HttpOnly`, `SameSite=Lax` cookie, sent only to `/api/admin`. Only its hash is stored, and signing out deletes the session |
| Passwords        | Hashed with scrypt, which is part of Python's standard library                                                                                          |
| Permissions      | Checked in the API on every administration request, never only in the app                                                                               |
| Forged requests  | The API rejects changes whose `Origin` header is not our own address                                                                                    |
| Injected content | React escapes text, queries use parameters, and a content security policy limits scripts                                                                |
| Private data     | Public responses have their own types, which contain age but not date of birth (PRV-1)                                                                  |

Sessions are stored in the database rather than in signed tokens (JWT), because they can then be ended at once. The cookie is marked `Secure` when the site runs on HTTPS. The local demo uses plain HTTP.

## Startup, seed data and simulation

1. The database starts and reports that it is ready.
2. The API applies migrations, then adds seed data only if it has not been added before (OPS-1).
3. The gateway starts once the API and both applications are healthy.

**Seed data** is created through the services, so its standings and change log are real. Dates are relative to the day of the first start, so the tour is always in progress when a reviewer opens it.

**The simulation** plans all its steps in the database when a commissaire starts it. A small loop in the API carries out each step when it is due, through the same services a commissaire uses. A restart therefore continues where it stopped. If a step becomes invalid, for example because someone edited the same stage, the simulation stops and leaves the results as they are.

## Testing

| What                                          | How                                                                                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classifications, gaps, ties, movement, status | Unit tests without a database, including the [worked example](./2-3-domain-modelling.md#worked-example) and every [edge case](./2-3-domain-modelling.md#edge-cases) |
| Saving, correcting, conflicts, change log     | API tests against a real PostgreSQL                                                                                                                                 |
| Permissions and drafts                        | API tests that try every change without an account and with the wrong role                                                                                          |
| Speed of recalculation                        | A timed test with 21 stages and 180 riders                                                                                                                          |
| Time and gap formatting, result entry form    | Vitest                                                                                                                                                              |
| Main flow from setup to fan page              | Checked in Chrome, at 360 px and with only the keyboard                                                                                                             |

## Scaling

Design only, covered in [Scaling and evolution](./3-3-scaling.md). The current design leaves room for it:

- Public data depends only on the race version, so responses can be cached and shared between viewers.
- Polling can be replaced with server-sent events without changing how data is saved.
- Both applications are static files, so they can be served from a content delivery network (CDN). Before running several API containers, the simulation loop must ensure that each step runs only once.
- Live positions would be a separate service with its own storage. They never affect official results.

## Order of work

1. Domain calculation with its tests.
2. Database, services and API for setup and results, with settings and demo mode.
3. Seed data and the full Docker setup.
4. Fan app.
5. Administration app: result entry first, then race setup.
6. _Should_ features, in the order set in [Features](./2-2-features.md).
7. Pre-rendered fan pages.
8. Delivery: documentation, and [preparation for deployment](./3-4-deployment.md#what-the-project-must-support).

If time runs short, the deployment work in step 8 is cut before the simulated race in step 6. The fan app comes before administration because seed data already fills it, so the product can be shown early.

## Risks

| Risk                                                     | Response                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Fan pages are harder to find until they are pre-rendered | Accepted for the MVP. Readable addresses and page titles are there from the start |
| Two applications drift apart in look or behaviour        | Shared formatting, status labels and standings table                              |
| Result entry is the most complex screen                  | Built before race setup, with the simplest layout that works by keyboard          |
| Race setup has many forms                                | Plain forms with shared components, and no drag and drop                          |
| Building the images needs internet access                | Only for the first start. The running app needs none (OPS-3)                      |

## Approved dependencies

Only the developer installs these. Anything not listed needs approval first. `openapi-typescript` has its own installation with TypeScript 5, because it does not accept TypeScript 6.

| Used for                 | Dependencies                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| API                      | `fastapi`, `uvicorn`, `sqlalchemy`, `alembic`, `psycopg`                                                     |
| API tests                | `pytest`, `httpx2`                                                                                           |
| Frontend                 | `react`, `react-dom`, `react-router`                                                                         |
| Frontend build and tests | `vite`, `@vitejs/plugin-react`, `sass`, `typescript`, `openapi-typescript`, `vitest`, React type definitions |
| Development tools        | `uv`, `ruff`, `ty`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `prettier`     |
| Docker images            | `python`, `node` (build only), `postgres`, `caddy`, `uv` (build only)                                        |

The first `docker compose up` downloads all of them, so the developer runs it.
