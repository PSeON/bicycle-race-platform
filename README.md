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

| To                                  | Run                                                                  |
| ----------------------------------- | -------------------------------------------------------------------- |
| Stop the app and keep its data      | `docker compose down`                                                |
| Delete all data and start fresh     | `docker compose down --volumes`, then start again                    |
| Rebuild after changing the code     | `docker compose up --build`                                          |
| Rebuild and replace one application | `docker compose up --build --detach --no-deps admin` (or `fan`)      |
| Read the logs of one part           | `docker compose logs api` (or `database`, `fan`, `admin`, `gateway`) |

### Demo credentials

Sign in at http://localhost:8080/admin with one of these accounts:

| Role        | Username      | Password           | Can                                               |
| ----------- | ------------- | ------------------ | ------------------------------------------------- |
| Organiser   | `organiser`   | `organiser-demo`   | Set up and publish races, start and finish stages |
| Commissaire | `commissaire` | `commissaire-demo` | Record, confirm and correct results               |

**They exist only in demo mode**, which is on by default when the app runs locally. Outside demo mode, the app refuses to start with a database that contains them. Never use demo mode on a server that others can reach.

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

Without demo accounts, add the first one yourself. The command asks for the password:

```sh
docker compose exec api python -m app.add_account --username anna --name "Anna Berg" --role organiser
```

## 1. Goals

Initial project goals are described in: [Goals](./docs/1-goals.md).

## 2. Product design

Who the platform is for, what it does, how it models bicycle racing and how people use it.

| Document                                                  | Description                                                                                                 |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [Core design requirements](./docs/2-core-requirements.md) | A list of design requirements we must follow.                                                               |
| [Target audiences](./docs/2-target-audiences.md)          | Organisers, commissaires, team staff, fans and media, and the key needs of each group.                      |
| [Competitors](./docs/2-competitors.md)                    | Competitors analysis.                                                                                       |
| [Features](./docs/2-features.md)                          | The features for managing, viewing and tracking races, the scope of the MVP, and what was left out and why. |
| [Domain modeling](./docs/2-domain-modelling.md)           | The main concepts and how they relate.                                                                      |
| [User flows](./docs/2-user-flows.md)                      | The steps users take to complete their main tasks.                                                          |

## 3. Technical design

How the system is built, why it is built that way and how it can grow.

| Document                                     | Description                                                                                                      |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Design document](./docs/3-tech-design.md)   | The whole picture: components, technologies, key decisions and their trade-offs.                                 |
| [Design system](./docs/3-design-system.md)   | How the fan app looks and why, with sample pages to try.                                                         |
| [Architecture](./docs/3-architecture.md)     | How each part works: data model, saving, calculation, API, security and frontend.                                |
| [Scaling and evolution](./docs/3-scaling.md) | How the design could support live tracking during a stage and many concurrent viewers.                           |
| [Deployment](./docs/3-deployment.md)         | How the platform could run on Amazon Web Services, with releases that switch without downtime and can be undone. |

## 4. Implementation

The order of work and the approved packages are in the [Plan](./docs/4-plan.md).

### 4.1. Coding conventions

How do we must write our code.

| Document                                                           | Description                                                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| [Python conventions](./docs/4-python-conventions.md)               |                                                                                    |
| [TypeScript/React conventions](./docs/4-typescript-conventions.md) |                                                                                    |
| [CSS conventions](./docs/4-css-conventions.md)                     |                                                                                    |
| [Seed data](./docs/4-seed-data.md)                                 | The invented races, teams and riders that make the app useful as soon as it opens. |
| [Tests](./docs/4-tests.md)                                         | Automated tests for the logic where correctness matters most.                      |

## 5. AI usage

Which AI tools were used and how, where they helped or failed, and what was changed by hand.

Read more: [AI usage](./docs/5-ai-usage.md)
