# Plan

This document lists the order of work and the packages the project may use. What is built is described in [Technical design](./3-tech-design.md).

**Status: accepted.** The project setup and steps 1 to 3 are done. Step 4 has started: the [design](./3-design-system.md) is in review, and live updates and reloading after a release are built.

## Order of work

1. Domain calculation with its tests.
2. Database, services and API for setup and results, with settings, demo mode, the `migrate` container and [migrations without downtime](./4-python-conventions.md#migrations).
3. Seed data and the full Docker setup.
4. Fan app, including pages that stay open during a deployment.
5. Administration app: result entry first, then race setup. It handles open pages the same way, but asks before reloading.
6. _Should_ features, in the order set in [Features](./2-features.md).
7. Pre-rendered fan pages.
8. Delivery: documentation, and [preparation for deployment](./3-deployment.md#what-the-project-must-support).

If time runs short, the deployment work in step 8 is cut before the simulated race in step 6. The fan app comes before administration because seed data already fills it, so the product can be shown early.

## Approved dependencies

Only the developer installs these. Anything not listed needs approval first. `openapi-typescript` has its own installation with TypeScript 5, because it does not accept TypeScript 6.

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
