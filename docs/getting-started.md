# Getting started

## Run the app

You need [Docker](https://docs.docker.com/get-docker/) with Compose, and an internet connection for the first start. From the repository root, run:

```sh
docker compose up
```

The first start takes a few minutes, because it downloads and builds everything. Then open:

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

## Develop

This is needed only for changing the code. It requires [uv](https://docs.astral.sh/uv/) and Node.js 26 or later.

Install the packages once:

```sh
(cd backend && uv sync --no-build)
(cd frontend && npm ci)
(cd frontend/fan && npm ci)
(cd frontend/admin && npm ci)
```

Run every check (formatting, linting, types, tests and builds):

```sh
python3 tools/check.py
```

The rules for the code are in the [Python](./4-1-python-conventions.md), [TypeScript](./4-1-typescript-conventions.md) and [CSS](./4-1-css-conventions.md) conventions.
