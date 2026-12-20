# Bicycle Race Platform

A system for managing, viewing and tracking bicycle races, both multi-stage tours and one-day classics. The full brief is in [docs/1-goals.md](docs/1-goals.md). Read it before making product or architecture decisions.

## Documentation

- `docs/` is the source of truth for the project.
- Before starting any task, read the relevant files in `docs/` and analyze how well the task fits them.
- If the task contradicts an existing statement in `docs/`, stop before making any changes. Point out each contradiction, citing the file and the statement, and let the developer decide how to resolve it.
- `docs/` must always be in sync with the code. Update the affected files in `docs/` as part of the same task as the code change.
- If you find that the code and `docs/` already disagree, report it to the developer. Do not silently change either one to match.

## Constraints

- Time limit: 2 days. Prefer depth over breadth: a few features done well beat many half-finished ones.
- Backend: Python. Frontend: TypeScript + React.
- The whole system starts with a single `docker compose up` on a clean machine: no manual steps, no external accounts or paid API keys, no local installs beyond Docker.
- Realistic seed data makes the app useful as soon as it opens (e.g. a tour with several stages, teams and riders). A way to simulate a race in progress is a strong plus.
- Automated tests go where they matter most, e.g. classification and time-gap calculations.
- Scaling (live tracking during a stage, many concurrent viewers) is design only. Do not build it.

## Deliverables

- Git repository with full source code and commit history.
- `README.md`: run instructions, demo credentials, short tour of the app.
- Design document (`DESIGN.md` or PDF, 2–5 pages): product design and technical design, including what was left out of the MVP and why.
- AI usage note: tools used, how they were used, where they helped or failed, what was changed by hand.
- Optional: 3–5 minute screen recording.

## Evaluation

Product thinking 25%, technical design 25%, working software 25%, code quality 15%, use of AI 10%.

## Rules

- Never download, install or run code from the internet. Only the user can download and install apps, tools and libraries. Searching for information is fine. When a tool, library or package is needed, ask first. Running the already-installed dependencies and the project's own code (`npm test`, `npm run build`) is fine. Using Chrome with puppeteer-core is also fine.
- Custom tools are written in either Python or Node.js only. Shell scripts are allowed as short wrappers around Docker commands, without logic of their own.
- Do not read, write or enumerate anything outside this repository. The session scratchpad is the only exception.
