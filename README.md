# Bicycle Race Platform

A system for managing, viewing and tracking bicycle races, both multi-stage tours like the Tour de France and one-day classics. The backend is written in Python, the frontend in TypeScript and React.

## Getting started

You need [Docker](https://docs.docker.com/get-docker/) with Compose, and an internet connection for the first start. From the repository root, run:

```sh
docker compose up
```

This starts the whole system, including seed data. No manual steps, external accounts or API keys are needed. The first start takes a few minutes, because it downloads and builds everything. Then open:

| Address                     | What it shows                                                      |
| --------------------------- | ------------------------------------------------------------------ |
| http://localhost:8080       | Public pages                                                       |
| http://localhost:8080/admin | Administration, for organisers, commissaires and the administrator |

| To                                  | Run                                                                  |
| ----------------------------------- | -------------------------------------------------------------------- |
| Stop the app and keep its data      | `docker compose down`                                                |
| Delete all data and start fresh     | `docker compose down --volumes`, then start again                    |
| Rebuild after changing the code     | `docker compose up --build`                                          |
| Rebuild and replace one application | `docker compose up --build --detach --no-deps admin` (or `fan`)      |
| Read the logs of one part           | `docker compose logs api` (or `database`, `fan`, `admin`, `gateway`) |

### Demo credentials

Sign in at http://localhost:8080/admin with one of these accounts:

| Role          | Username      | Password           | Can                                                            |
| ------------- | ------------- | ------------------ | -------------------------------------------------------------- |
| Administrator | `admin`       | `admin-demo`       | Everything in every race, and manage users                     |
| Organiser     | `organiser`   | `organiser-demo`   | Set up and run their own races, add commissaires               |
| Organiser     | `organiser2`  | `organiser2-demo`  | The same, with a different race                                |
| Commissaire   | `commissaire` | `commissaire-demo` | Record and confirm results of assigned races, simulate a stage |

**They exist only in demo mode**, which is on by default when the app runs locally. Outside demo mode, the app refuses to start with a database that contains them. Never use demo mode on a server that others can reach.

## A short tour

The seed data is described in [Seed data](./docs/4-seed-data.md). It is made so that every part of the app has something to show from the first start.

**Fan site, at http://localhost:8080**

1. The start page lists the races: the Tour of the Three Lakes in progress with its leader, the Harbour Classic finished this season and upcoming next year.
2. Open the tour. Its page shows the current standings, the stages and where each one stands. Stage 5 is provisional, so it is marked as not final yet.
3. Open a stage for its results, then the general, points, mountains and youth standings after it. Stage 2 shows a correction after a disqualification, and stage 3 shows time-trial times with hundredths.
4. Open a rider or a team from any table. Everything works on a phone too.

**Administration as the commissaire, at http://localhost:8080/admin**

1. Sign in as `commissaire`. The tree shows only Races and the Change log.
2. Open the Tour of the Three Lakes. It opens at the results of stage 5, which wait for confirmation.
3. Check the finish order and the tabs for each sprint and climb, Out of the race and Penalties. Start numbers are typed in order, and "=" gives a rider the same time as the one ahead.
4. Choose Confirm results…. The confirmation says what changes, then the standings are recalculated and the fan site shows the results as official.
5. Open stage 2 to see how a correction of official results is asked for and recorded.

**See a race in progress**, in two windows side by side

1. Open stage 6 of the Tour of the Three Lakes on the fan site.
2. In the administration, signed in as `commissaire`, open the results of stage 6 and choose Simulate stage….
3. Within two minutes, the sprints, the climbs and the finish appear in both windows without a reload.
4. The results stay provisional until you choose Confirm results….

**Administration as the organiser**

1. Sign in as `organiser`. The tree also has Series, Teams, Riders and Users, each a list with a filter, a sort order, New, and checkboxes for deleting. Users are deactivated instead.
2. Open the Tour of the Three Lakes next year, a draft. Its Details tab lists what is missing before it can be published, with links to the place to fix it.
3. Create a test race with New. Add a stage on the Stages tab, then teams and riders on the Start list tab. Publish it, and open it on the fan site with View on fan site.
4. On the Stages tab of the tour in progress, start, finish or cancel the next stage.
5. Tick the test race in the list and delete it. The confirmation says what deleting does to each item, and can also delete its teams and riders that are in no other race.
6. Open the Change log to see who changed what and when, with the values before and after.

**Users, as the administrator**

1. Sign in as `admin`. The list of races shows those of both organisers, with their owner.
2. Open Users and add a commissaire with a first password.
3. On the Details tab of a race, choose them under People, next to the owner.
4. In a private window, sign in as the new commissaire. The app asks for a password of their own, then shows only the chosen races.
5. Sign in as `organiser2` to see only the Forest Hills Classic. Teams that also ride in the other organiser's races are read-only there.

## Design document

A short summary of the product and technical design, in a few pages: [DESIGN.md](./DESIGN.md). The documents below have the details.

## Develop

In development, changes to the code appear at once, without rebuilding. Start only the part you work on, with the script or the command:

| Part           | Shortcut script        | Run                                                         | Open                        |
| -------------- | ---------------------- | ----------------------------------------------------------- | --------------------------- |
| Public pages   | `scripts/dev-fan.sh`   | `docker compose -f docker-compose.dev.yml up --build fan`   | http://localhost:8081       |
| Administration | `scripts/dev-admin.sh` | `docker compose -f docker-compose.dev.yml up --build admin` | http://localhost:8081/admin |
| API            | `scripts/dev-api.sh`   | `docker compose -f docker-compose.dev.yml up --build api`   | http://localhost:8000/docs  |
| Everything     | `scripts/dev-all.sh`   | `docker compose -f docker-compose.dev.yml up --build`       | All of the above            |

- **Everything a part needs starts with it**: the gateway, the API and its database.
- **Stop** the part with Ctrl+C. The gateway, API and database keep running, so the next start is faster. To stop them too: `docker compose -f docker-compose.dev.yml down`, or `scripts/dev-stop.sh`.
- **Development has its own data**, separate from the normal app on port 8080. Both can run at the same time, but signing in to one signs you out of the other, because browsers share cookies between ports.
- **The content security policy is looser in development.** Check finished work in the normal app: `docker compose up --build`.

#### Lint and test

| Part           | Does       | Shortcut script         | Run                                                                                      |
| -------------- | ---------- | ----------------------- | ---------------------------------------------------------------------------------------- |
| Public pages   | Lint       | `scripts/lint-fan.sh`   | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build fan npm run lint`   |
|                | Unit tests | `scripts/test-fan.sh`   | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build fan npm run test`   |
| Administration | Lint       | `scripts/lint-admin.sh` | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build admin npm run lint` |
|                | Unit tests | `scripts/test-admin.sh` | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build admin npm run test` |
| API            | Lint       | `scripts/lint-api.sh`   | `docker compose -f docker-compose.dev.yml run --rm --no-deps --build api python lint.py` |
|                | Unit tests | `scripts/test-api.sh`   | `docker compose -f docker-compose.dev.yml run --rm --build api pytest`                   |

**After changing the API**, run `scripts/api-types.sh`. It updates the TypeScript types that both applications use.

**To run only some tests**, add a part of the file name: `scripts/test-fan.sh classNames`, or `scripts/test-api.sh -k health`.

The API tests use their own database, next to the development one, so they never change your development data.

## Build for deployment

Build the images of all parts, or only one of them (`fan`, `admin`, `api`, `migrate` or `gateway`). `migrate` updates the database before the API starts:

```sh
VERSION=1.0 docker compose build
VERSION=1.0 docker compose build fan
```

The images are named `bicycle-race-platform/fan:1.0` and so on. Without `VERSION`, they are tagged `latest`.

Anywhere except on your own computer, set these before `docker compose up`, for example in a file named `.env`:

| Setting                                                            | Default               | Set it to                                                              |
| ------------------------------------------------------------------ | --------------------- | ---------------------------------------------------------------------- |
| `DEMO_MODE`                                                        | `on`                  | `off`, which leaves out demo accounts and refuses the default password |
| `DATABASE_PASSWORD`                                                | `races`               | A long random password                                                 |
| `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER` | The included database | The address of another database, if you use one                        |
| `PUBLIC_PORT`                                                      | `8080`                | The port of the site                                                   |

Without demo accounts, add the administrator yourself. There can be only one, who then adds everyone else in the app. The command asks for the password:

```sh
docker compose exec api python -m app.add_account --username anna --name "Anna Berg" --role admin
```

The administrator can reset every password except their own. If they forget it:

```sh
docker compose exec api python -m app.reset_password --username anna
```

## 1. Goals

Initial project goals are described in: [Goals](./docs/1-goals.md).

## 2. Product design

Who the platform is for, what it does, how it models bicycle racing and how people use it.

| Document                                                  | Description                                                                                                 |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Core design requirements](./docs/2-core-requirements.md) | A list of design requirements we must follow.                                                               |
| [Target audiences](./docs/2-target-audiences.md)          | Organisers, commissaires, team staff, fans and media, and the key needs of each group.                      |
| [Competitors](./docs/2-competitors.md)                    | Competitor analysis.                                                                                        |
| [Features](./docs/2-features.md)                          | The features for managing, viewing and tracking races, the scope of the MVP, and what was left out and why. |
| [Domain modelling](./docs/2-domain-modelling.md)          | The main concepts and how they relate.                                                                      |
| [User flows](./docs/2-user-flows.md)                      | The steps users take to complete their main tasks.                                                          |

## 3. Technical design

How the system is built, why it is built that way and how it can grow.

| Document                                     | Description                                                                                                      |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Design document](./docs/3-tech-design.md)   | The whole picture: components, technologies, key decisions and their trade-offs.                                 |
| [Design system](./docs/3-design-system.md)   | How the fan and administration apps look and why, with sample pages to try.                                      |
| [Architecture](./docs/3-architecture.md)     | How each part works: data model, saving, calculation, API, security and frontend.                                |
| [Scaling and evolution](./docs/3-scaling.md) | How the design could support live tracking during a stage and many concurrent viewers.                           |
| [Deployment](./docs/3-deployment.md)         | How the platform could run on Amazon Web Services, with releases that switch without downtime and can be undone. |

## 4. Implementation

How we write our code.

| Document                                                           | Description                                                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| [Python conventions](./docs/4-python-conventions.md)               | Tools, typing, domain code, routes, transactions, migrations and errors.           |
| [TypeScript/React conventions](./docs/4-typescript-conventions.md) | Tools, packages, types, modules, components and pages.                             |
| [CSS conventions](./docs/4-css-conventions.md)                     | Files, class names, layers and design tokens.                                      |
| [Seed data](./docs/4-seed-data.md)                                 | The invented races, teams and riders that make the app useful as soon as it opens. |
| [Tests](./docs/4-tests.md)                                         | Automated tests for the logic where correctness matters most.                      |

### Approved dependencies

Only the developer installs these. Anything not listed needs approval first.

| Used for                    | Dependencies                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ |
| API                         | `fastapi`, `uvicorn`, `sqlalchemy`, `alembic`, `psycopg`                                                     |
| API tests                   | `pytest`, `httpx2`                                                                                           |
| Frontend                    | `react`, `react-dom`, `react-router`                                                                         |
| Frontend build and tests    | `vite`, `@vitejs/plugin-react`, `sass`, `typescript`, `openapi-typescript`, `vitest`, React type definitions |
| Development tools           | `uv`, `ruff`, `ty`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `prettier`     |
| Screenshots, outside Docker | `puppeteer-core` with the developer's own Chrome                                                             |
| Docker images               | `python`, `node` (build only), `postgres`, `caddy`, `uv` (build only)                                        |

The first `docker compose up` downloads all of them, so the developer runs it.

## 5. AI usage

Which AI tools were used and how, where they helped or failed, and what was changed by hand.

Read more: [AI usage](AI_USAGE.md)
