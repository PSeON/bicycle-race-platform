# Technical design

This document gives the whole picture: what the system consists of, and why it is built this way. [Architecture](./3-architecture.md) explains how each part works. [Scaling](./3-scaling.md) and [Deployment](./3-deployment.md) describe how it could grow and be hosted, and the [Plan](./4-plan.md) the order of work.

It implements the [Features](./2-features.md), [Domain modelling](./2-domain-modelling.md) and [User flows](./2-user-flows.md), which take precedence if they disagree. Codes such as INT-1 refer to [Core design requirements](./2-core-requirements.md).

**Status: accepted.** So far the project setup, the domain package, the database tables, signing in, race setup, recording results and the change log are built.

## Summary

- **Five containers:** a gateway, the two applications, a Python API and a PostgreSQL database. A sixth prepares the database at startup and then stops.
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

If any step fails, nothing is saved and viewers keep seeing the previous state (INT-1). The details are in [Saving changes](./3-architecture.md#saving-changes) and [Live updates](./3-architecture.md#reading-data-and-live-updates).

## Technology

| Area        | Choice                                                  | Main reason                                                | Alternative considered                                                                  | What we give up                                                                                                                                    |
| ----------- | ------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| API         | Python 3.14, FastAPI, Pydantic                          | Validates input and generates API documentation from types | Django: its admin and templates would go unused                                         | Ready-made sign-in and administration screens                                                                                                      |
| Database    | PostgreSQL 18                                           | Row locks, strong constraints, JSON columns                | SQLite: one container fewer, but only one writer at a time and a harder path to scaling | Starting without waiting for a database, and tests that need no container                                                                          |
| Data access | SQLAlchemy 2, Alembic, psycopg                          | Mature, with versioned migrations                          | Plain SQL: more code to map rows                                                        | Some code only copies data between its models and the domain types                                                                                 |
| Frontend    | TypeScript, React 19, Vite, React Router 8 as a library | Builds to static files, and loads data per page            | Next.js or React Router in framework mode: built around a Node.js server                | Ready-made caching and retries. Polling and "last updated" are our own small code                                                                  |
| Styling     | SCSS, readable class names, CSS variables, system fonts | No extra code in the browser, works offline (OPS-3)        | A component library: faster start, but harder to fit dense result tables                | Ready-made accessible components, and automatic protection against clashing class names. Dialogs and menus use native HTML elements where possible |
| Gateway     | Caddy                                                   | Short configuration, and HTTPS later                       | nginx: equally capable, more configuration                                              | -                                                                                                                                                  |
| Tests       | pytest, Vitest                                          | Standard for each language                                 | -                                                                                       | -                                                                                                                                                  |

Python and PostgreSQL are one major version behind the newest, because 3.15 and 19 were released only in October and November 2026. TypeScript types for the API are generated from its OpenAPI description, so the two sides cannot drift apart unnoticed. The build uses the current LTS version of Node.js.

## Key decisions and trade-offs

Each link leads to the details and reasons. Most also say what would make us change our minds.

| Decision                                                                                                                     | Main cost we accept                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [Poll a version number](./3-architecture.md#why-polling), instead of keeping connections open                                | Many small requests, and a delay of a few seconds                                                                                |
| [Store calculated standings](./3-architecture.md#why-standings-are-stored), instead of calculating them on each read         | A second copy of data that must be replaced on every change                                                                      |
| [Keep a change log](./3-architecture.md#why-a-change-log-and-not-an-event-history), not an event history                     | Past states cannot be rebuilt automatically                                                                                      |
| [Use one version per result set](./3-architecture.md#why-one-version-per-result-set), not per section                        | Occasional warnings when two people edit different sections                                                                      |
| [Write synchronous Python](./3-architecture.md#why-synchronous-python)                                                       | Fewer simultaneous requests per process                                                                                          |
| [Store sessions in the database](./3-architecture.md#why-sessions-are-stored-in-the-database), not in signed tokens          | One more database query per administration request                                                                               |
| [Check the request's origin](./3-architecture.md#why-the-origin-check-is-enough), instead of using form tokens               | Only browsers can use the administration API easily                                                                              |
| [Build two single-page applications](./3-architecture.md#frontend-applications)                                              | Content is missing from the first response until pages are [pre-rendered](./3-architecture.md#later-step-pre-rendered-fan-pages) |
| [Run the simulation inside the API](./3-architecture.md#why-the-simulation-runs-inside-the-api), not in a separate container | Each step must be claimed in the database, so that only one copy of the API runs it                                              |
| [Host on ECS](./3-deployment.md#why-ecs) if it is ever deployed, with the [database on RDS](./3-deployment.md#database)      | More to configure on AWS than one server, and higher costs                                                                       |
| [Never reverse a migration](./3-deployment.md#going-back)                                                                    | Some database changes are spread over several releases                                                                           |

## Scaling

Design only, covered in [Scaling and evolution](./3-scaling.md). The current design leaves room for it:

- Public data depends only on the race version, so responses can be cached and shared between viewers.
- Polling can be replaced with server-sent events without changing how data is saved.
- Both applications are static files, so they can be served from a content delivery network (CDN). Several copies of the API can run at once.
- Live positions would be a separate service with its own storage. They never affect official results.

## Risks

| Risk                                                     | Response                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Fan pages are harder to find until they are pre-rendered | Accepted for the MVP. Readable addresses and page titles are there from the start |
| Two applications drift apart in look or behaviour        | Shared formatting, status labels and standings table                              |
| Result entry is the most complex screen                  | Built before race setup, with the simplest layout that works by keyboard          |
| Race setup has many forms                                | Plain forms with shared components, and no drag and drop                          |
| Building the images needs internet access                | Only for the first start. The running app needs none (OPS-3)                      |
