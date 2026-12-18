# Scaling and evolution

This document describes how the platform could serve many more viewers, show live positions and grow new features. **It is design only. None of it will be built in the MVP**, and all traffic figures are assumptions used for estimates.

It starts from the system in [Technical design](./3-tech-design.md) and [Architecture](./3-1-architecture.md).

## Where the load comes from

Reading grows with the audience. Writing does not: even a large race has a handful of commissaires, and each race is locked separately, so races do not slow each other down.

For 100,000 people watching one race:

| Source          | Estimate                         | Without caching                                       |
| --------------- | -------------------------------- | ----------------------------------------------------- |
| Version polling | 100,000 ÷ 5 seconds              | 20,000 requests per second, even when nothing changes |
| A new result    | Every open page reloads its data | 100,000 larger requests within about 5 seconds        |
| Saving results  | A few commissaires               | A few requests per minute                             |

The answers are the same for everyone, so the solution is to share them, not to add servers.

## Growth steps

Each step is taken only when the previous one is no longer enough.

| Step | Change                                        | Take it when                                                     |
| ---- | --------------------------------------------- | ---------------------------------------------------------------- |
| 1    | Put a CDN in front of the public site and API | Before any public launch with a large audience                   |
| 2    | Run several API containers                    | One container is too busy, or updates must not interrupt service |
| 3    | Add a read-only database copy                 | Reads that miss the cache slow down saving                       |
| 4    | Replace polling with server-sent events       | Updates must arrive within about a second                        |

### Caching public answers

| Answer                                          | Cached for  | Why it is safe                                                 |
| ----------------------------------------------- | ----------- | -------------------------------------------------------------- |
| Race version                                    | 1 second    | Adds at most 1 second of delay                                 |
| Race data, requested with `?v=` and the version | A long time | A new version is a new address, so nothing needs to be cleared |
| List of races                                   | 30 seconds  | Changes rarely                                                 |
| `/api/admin`                                    | Never       | Private                                                        |

- **The load no longer depends on the audience.** If the CDN merges identical requests, each of its locations asks the API for a version about once per second, for 100 viewers or 100,000.
- **Updates stay within the target.** Polling (5 seconds), caching (1) and recalculation (up to 1) add up to about 7 seconds, which leaves 3 of the 10 allowed by PRF-2 for loading the data.
- **Only the current version is cached.** If the requested version is not the one the API has, the answer is marked as not cacheable. Otherwise, someone could request a future version early and leave old data under its address.
- **Unpublishing is not possible in the product.** If it is ever added, cached pages must also be cleared.

### Several API containers

The API keeps no user state in memory, so containers can be added freely once three things change:

- **Simulation.** Each step is claimed with `SELECT … FOR UPDATE SKIP LOCKED` and marked as done in the same transaction as its results. Only one container can then carry it out.
- **Migrations.** They run once as a separate step before deployment, not when each container starts. Changes are made in two releases, adding first and removing later, so old and new containers can run together.
- **Connections.** Each container has a limited pool, and a connection pooler such as PgBouncer is added if their total approaches the database limit.

### A read-only database copy

A copy can be slightly behind. A viewer could see version 43 and then receive the data of version 42. The version inside each answer already reveals this, so the page tries again shortly and the older answer is not cached.

Administration always reads from the main database, because commissaires must see their own changes at once.

### From polling to server-sent events

```mermaid
flowchart LR
    A[API] -- "save and notify" --> D[(PostgreSQL)]
    D -- "version 43" --> N[Notification service]
    N -- "version 43" --> B[Open pages]
    B -- "load data for version 43" --> C[CDN]
    C -. "first request only" .-> A
```

- PostgreSQL's `NOTIFY` sends the new version only when the transaction is saved, so no one hears about a change that failed.
- A small separate service holds the connections, so slow or numerous viewers cannot affect saving results.
- Only the version is sent. Pages load data as before, and fall back to polling if the connection fails.
- Pages wait a random moment of up to one second before loading, to spread the requests.

## Live tracking during a stage

Live positions are frequent, approximate and soon outdated. Official results are rare, exact and permanent. They therefore use separate services and storage, and a tracking failure cannot affect results.

```mermaid
flowchart LR
    T[Trackers on bicycles] --> I[Receiver]
    I --> Q[Message stream]
    Q --> P[Position processor]
    R[Route, start list,<br/>standings] --> P
    P --> S[(Position history)]
    P -- "every 2 seconds" --> L[Live snapshot]
    L --> C[CDN] --> V[Viewers]
```

1. **Receive.** The receiver checks that a tracker is known and stores its message in the stream at once. The stream absorbs bursts after trackers regain their signal.
2. **Place on the route.** The processor turns coordinates into kilometres from the start. It ignores impossible jumps and late, out-of-order messages.
3. **Calculate.** Riders close together form a group. The gap between groups is the time since the leaders passed the same point, which is more useful than distance on a climb.
4. **Publish.** One snapshot for the whole race is written every 2 seconds and shared by all viewers.

**Estimated volume.** 180 riders sending one position per second produce about 3.2 million positions in a five-hour stage, or 68 million in a 21-stage tour. Receiving 180 messages per second is modest. Delivering them to viewers is the difficult part, and the shared snapshot solves it.

**What the product needs first**

- A route for each stage as a line on a map. Today a stage has only its distance and the position of sprints and climbs.
- A link between each tracker and a start number, per stage.
- Riders' agreement to being tracked, and a limit on how long positions are kept.

**Rules for showing it**

- Live gaps and a virtual general classification are labelled as estimates and never stored as standings. Viewers must not confuse them with provisional results.
- If a tracker goes silent, the rider keeps the last position with its age, and is not shown as having abandoned. Only a commissaire records that.

## How the product could grow

| Addition                    | What changes                                                                                | What stays                                    |
| --------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Team classification         | A new calculation, and standings rows that can refer to a team                              | Saving, versions, status and pages            |
| Start list import           | A file reader that shows errors before anything is saved                                    | The setup services and their checks           |
| Results from timing systems | Access keys for machines, and a connector for each system that saves results as provisional | Validation, and confirmation by a commissaire |
| Permissions per race        | A table linking users to races, and one more check in the API                               | Roles                                         |
| Notifications               | A service that listens for new versions, like the one for server-sent events                | Saving results                                |
| Statistics across races     | A separate copy of the results, organised for such queries                                  | The main database                             |

## What to measure

These figures show when the next step is needed:

| Measure                                                      | Reason                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------- |
| Time from saving a result to its appearance on a test page   | The viewer's real experience of PRF-2                      |
| Share of public requests answered by the CDN                 | A sudden drop sends the full load to the API               |
| Duration of a save, and time spent waiting for the race lock | Shows whether recalculating everything is still affordable |
| Open database connections                                    | The first limit reached when containers are added          |
| Age of the live snapshot, if tracking exists                 | Reveals a stopped processor                                |
