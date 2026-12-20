# Bicycle Race Platform

A system for managing, viewing and tracking bicycle races, both multi-stage tours like the Tour de France and one-day classics. The backend is written in Python, the frontend in TypeScript and React.

## Getting started

You need [Docker](https://docs.docker.com/get-docker/) with Compose, and an internet connection for the first start. From the repository root, run:

```sh
docker compose up
```

This starts the whole system, including seed data. No manual steps, external accounts or API keys are needed. The first start takes a few minutes, because it downloads and builds everything. Then open:

| Address                     | What it shows                                   |
| --------------------------- | ----------------------------------------------- |
| http://localhost:8080       | Public pages                                    |
| http://localhost:8080/admin | Administration, for organisers and commissaires |

If port 8080 is already in use, change the first number of `"8080:80"` in `docker-compose.yml`.

| To                                  | Run                                                                  |
| ----------------------------------- | -------------------------------------------------------------------- |
| Stop the app and keep its data      | `docker compose down`                                                |
| Delete all data and start fresh     | `docker compose down --volumes`, then start again                    |
| Rebuild after changing the code     | `docker compose up --build`                                          |
| Rebuild and replace one application | `docker compose up --build --detach --no-deps admin` (or `fan`)      |
| Read the logs of one part           | `docker compose logs api` (or `database`, `fan`, `admin`, `gateway`) |

### Demo credentials

Demo accounts for trying the app in different user roles.

Read more: [Demo credentials](./docs/demo-credentials.md)

### Short tour

A walk through the main screens, using the seeded races.

Read more: [Short tour](./docs/short-tour.md)

### Develop

In development, changes to the code appear at once, without rebuilding. Start only the part you work on, with the script or the command:

| Part           | Run                                                         | Open                        | Script                 |
| -------------- | ----------------------------------------------------------- | --------------------------- | ---------------------- |
| Public pages   | `docker compose -f docker-compose.dev.yml up --build fan`   | http://localhost:8081       | `scripts/dev-fan.sh`   |
| Administration | `docker compose -f docker-compose.dev.yml up --build admin` | http://localhost:8081/admin | `scripts/dev-admin.sh` |
| API            | `docker compose -f docker-compose.dev.yml up --build api`   | http://localhost:8000/docs  | `scripts/dev-api.sh`   |
| Everything     | `docker compose -f docker-compose.dev.yml up --build`       | All of the above            | `scripts/dev-all.sh`   |

- **Everything a part needs starts with it**: the gateway, the API and its database.
- **An application that is not running** gives an error (502) from the gateway.
- **Stop** the part with Ctrl+C. The gateway, API and database keep running, so the next start is faster. To stop them too: `docker compose -f docker-compose.dev.yml down`, or `scripts/dev-stop.sh`.
- **Development has its own data**, separate from the normal app on port 8080. Both can run at the same time, but signing in to one signs you out of the other, because browsers share cookies between ports.
- **The content security policy is looser in development.** Check finished work in the normal app: `docker compose up --build`.

#### Lint and test

| Part           | Does       | Run                                                                                      | Script                  |
| -------------- | ---------- | ---------------------------------------------------------------------------------------- | ----------------------- |
| Public pages   | Lint       | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build fan npm run lint`   | `scripts/lint-fan.sh`   |
| Administration | Lint       | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build admin npm run lint` | `scripts/lint-admin.sh` |
| API            | Lint       | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build api python lint.py` | `scripts/lint-api.sh`   |
| Public pages   | Unit tests | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build fan npm run test`   | `scripts/test-fan.sh`   |
| Administration | Unit tests | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build admin npm run test` | `scripts/test-admin.sh` |
| API            | Unit tests | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build api pytest`         | `scripts/test-api.sh`   |

- **Lint changes your files.** It fixes what it can, formats the code, and then checks types and, for the applications, the build. It fails if a problem remains.
- **To run only some tests**, add a part of the file name: `scripts/test-fan.sh classNames`, or `scripts/test-api.sh -k health`.

After changing `frontend/shared`, lint and test both applications, because each compiles it with its own packages.

The containers run as user 1000, so files they format still belong to you. If `id -u` shows another number, put `DEV_UID=$(id -u)` in front of the commands. The scripts do this by themselves.

#### Editor

This is optional. To see types and errors while typing, also install the packages on your computer. This requires [uv](https://docs.astral.sh/uv/) and Node.js 26 or later:

```sh
(cd backend && uv sync --no-build)
(cd frontend/fan && npm ci)
(cd frontend/admin && npm ci)
```

If npm reports missing permissions, Docker created an empty `node_modules` folder. Delete it with `rmdir` and try again.

The rules for the code are in the [Python](./docs/4-1-python-conventions.md), [TypeScript](./docs/4-1-typescript-conventions.md) and [CSS](./docs/4-1-css-conventions.md) conventions.

### Build for deployment

Build the images of all parts, or only one of them (`fan`, `admin`, `api` or `gateway`):

```sh
VERSION=1.0 docker compose build
VERSION=1.0 docker compose build fan
```

The images are named `bicycle-race-platform/fan:1.0` and so on. Without `VERSION`, they are tagged `latest`.

## 1. Goals

Initial project goals are described in: [Goals](./docs/1-goals.md)

## 2. Product design

Who the platform is for, what it does, how it models bicycle racing and how people use it.

Read more: [Core design requirement](./docs/2-core-requirements.md)

### 2.1. Target audiences

The people involved in a race, such as organisers, commissaires, team staff, fans and media, and the key needs of each group.

Read more: [Target audiences](./docs/2-1-target-audiences.md), [Competitors](./docs/2-1-competitors.md)

### 2.2. Features

The features for managing, viewing and tracking races, the scope of the MVP, and what was left out and why.

Read more: [Features](./docs/2-2-features.md)

### 2.3. Domain modeling

The main concepts and how they relate: races, race series, stages, teams, riders, results, classifications, time gaps, abandons and penalties.

Read more: [Domain modeling](./docs/2-3-domain-modelling.md)

### 2.4. Main user flows

The steps users take to complete their main tasks, from managing a race to following its results.

Read more: [User flows](./docs/2-4-user-flows.md)

## 3. Technical design

How the system is built, why it is built that way and how it can grow.

Read more: [Design document](./docs/3-tech-design.md)

### 3.1. Architecture

The system's components, data model and API, and how data moves between them.

Read more: [Architecture](./docs/3-1-architecture.md)

### 3.2. Key decisions and trade-offs

The reasoning behind the main technical choices, including the database, the framework, live or polled updates, and authentication.

Read more: [Key decisions and trade-offs](./docs/3-2-decisions.md)

### 3.3. Scaling and evolution

How the design could support live tracking during a stage and many concurrent viewers. This part is design only and is not implemented.

Read more: [Scaling and evolution](./docs/3-3-scaling.md)

### 3.4. Deployment

How the platform could run on Amazon Web Services, with staging, production and temporary copies for pull requests. This is a design and has not been run on AWS.

Read more: [Deployment](./docs/3-4-deployment.md)

## 4. Implementation

### 4.1. Coding conventions

How do we must write our code.

- [Python conventions](./docs/4-1-python-conventions.md)
- [TypeScript/React conventions](./docs/4-1-typescript-conventions.md)
- [CSS conventions](./docs/4-1-css-conventions.md)

### 4.2. Seed data and race simulation

Realistic races, stages, teams and riders that make the app useful as soon as it opens, and a way to simulate a race in progress.

Read more: [Seed data and race simulation](./docs/4-2-seed-data.md)

### 4.3. Tests

Automated tests for the logic where correctness matters most, such as classification and time-gap calculations.

Read more: [Tests](./docs/4-3-tests.md)

## 5. AI usage

Which AI tools were used and how, where they helped or failed, and what was changed by hand.

Read more: [AI usage](./docs/5-ai-usage.md)
