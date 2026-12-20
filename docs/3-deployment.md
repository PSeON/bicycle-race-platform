# Deployment

This document describes how the platform would run on Amazon Web Services (AWS) and be deployed from GitHub. Running it locally is covered in the [README](../README.md#getting-started), and growth beyond this setup in [Scaling and evolution](./3-scaling.md).

**Status: accepted as a design.** No deployment is planned, and nothing here has been run on AWS. Times are estimates. Only the [preparation](#what-the-project-must-support) is part of the project.

## Summary

- **A release never changes.** Its images are built once, tested, and then used everywhere.
- **Going live only moves traffic.** The new release starts beside the old one and takes over all visitors at once, when it has passed its checks.
- **Going back is the same move**, in the other direction.
- **The database outlives every release.** Migrations always fit both the new and the previous release.
- **One or two copies of the app run in production**, chosen by a setting.

## What we require

| Situation                                         | Requirement                                                                   |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| Deploying, or going back one release              | No noticeable downtime (OPS-8)                                                |
| Our own application or server fails               | The site recovers by itself within minutes (OPS-9)                            |
| Number of copies                                  | One is enough, two must work (OPS-10)                                         |
| Database changes                                  | They fit the new and the previous release, and do not block visitors (OPS-11) |
| AWS itself fails, such as a data centre or region | Out of scope                                                                  |

## Environments

| Environment          | Deployed when                                | Runs on                              | Database                                      | Demo mode |
| -------------------- | -------------------------------------------- | ------------------------------------ | --------------------------------------------- | --------- |
| Local                | A developer starts it                        | Docker Compose                       | Our own PostgreSQL container                  | On        |
| Pull request preview | Opened or updated. Deleted when it is closed | Docker Compose, on one shared server | Our own PostgreSQL container, one per preview | On        |
| Staging              | Merged to `main`                             | Amazon ECS, one copy                 | Small Amazon RDS database                     | Off       |
| Production           | A person approves it in GitHub               | Amazon ECS, one or two copies        | Amazon RDS, with automatic backups            | Off       |

- **Production receives exactly the images that were tested on staging.** This is possible because they contain no addresses, passwords or settings of an environment.
- **Staging works like production**, so it also tests the deployment itself.
- **Previews may be interrupted** by an update or a failure, because only reviewers use them. A front server sends addresses such as `pr-42.preview.example.com` to the right one.

## Overview

```mermaid
flowchart LR
    V[Visitors] --> LB[Load balancer<br/>HTTPS]
    LB -- all traffic --> N1[New release<br/>copy 1]
    LB -- all traffic --> N2[New release<br/>copy 2, optional]
    LB -. ready to switch back .-> O[Previous release]
    N1 --> D[(Amazon RDS<br/>PostgreSQL)]
    N2 --> D
    O -.-> D
```

- **The containers run on Amazon ECS with Fargate**, so there are no servers to maintain.
- **`gateway`, `fan`, `admin` and `api` run together as one unit**, so a release always switches as a whole. They remain separate images, and a release can combine new and unchanged ones.
- **The load balancer provides HTTPS** and sends visitors only to healthy copies.
- **GitHub gets short-lived access to AWS** through OpenID Connect (OIDC), so no AWS keys are stored there.
- **Passwords are kept in AWS Secrets Manager** and passed to the containers as settings.

### One or two copies

|                    | One copy                                                         | Two copies                |
| ------------------ | ---------------------------------------------------------------- | ------------------------- |
| Deployment         | No noticeable downtime                                           | No noticeable downtime    |
| A copy fails       | ECS starts a new one. The site is down for a few minutes at most | The other copy carries on |
| Cost of containers | Lower                                                            | About double              |

Two copies need no extra code. During every deployment, the old and the new release run at the same time anyway.

### Why ECS

| Option                               | Benefit                                                           | Problem                                                                       |
| ------------------------------------ | ----------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **ECS Fargate with a load balancer** | Replaces failed copies, switches releases and goes back by itself | More to configure on AWS, and the load balancer costs money even for one copy |
| One server with Docker Compose       | Cheapest, and the same setup as locally                           | Switching is our own code, and a failed server has to be replaced             |
| Two servers with Docker Compose      | A failed server is not noticed                                    | We would have to coordinate switching and recovery between servers ourselves  |

**Reconsider when** a second copy will clearly never be needed. One server would then be simpler and cheaper.

## Database

**Development, tests and previews use our own PostgreSQL container.** It is free, starts with one command, and its data can be thrown away.

**Production should use Amazon RDS**, the managed PostgreSQL of AWS. The project contains nothing specific to RDS. It is ordinary PostgreSQL, so only the address and password differ.

| Option for production           | Benefit                                             | Problem                                                                           |
| ------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Amazon RDS**                  | Backups, recovery and security updates are built in | Costs more than running it ourselves                                              |
| PostgreSQL in our own container | Cheapest                                            | Backups, updates and recovery are our own work, and a mistake there loses results |
| Amazon Aurora                   | Recovers faster and grows further                   | More than we need, and not exactly the PostgreSQL we test with                    |

- **It never runs inside the application's unit.** Those containers are replaced with every release, and each copy would have its own results.
- **It is not reachable from the internet.** Only the API and the migrations can connect.
- **Backups are required.** They allow returning to a chosen moment, and the database is protected against deletion. Restoring one is practised before launch.
- **Backups are for accidents, not for going back a release.** Every result saved after the chosen moment would be lost.
- **A standby database is optional.** Without it, RDS recovers a failed database by itself, probably within minutes. Maintenance can cause a short interruption, so it is planned for a quiet hour.
- **The PostgreSQL version is the same everywhere.** Before the first deployment, we check that RDS offers it. A new major version may need a short planned interruption, outside the race season.

## A deployment step by step

1. **Check and build.** Lint and tests run, then the images are built and stored in Amazon ECR, tagged with the commit. If anything fails, nothing is deployed.
2. **Migrate.** The `migrate` container of the new release updates the database. The old release keeps serving visitors. If a migration fails, the deployment stops here.
3. **Start** the new release beside the old one, without visitors.
4. **Test it there:** its health, the main pages and a request that reads the database.
5. **Switch** all visitors to it at once. Requests already in progress finish on the old release.
6. **Watch.** The old release keeps running for a set time. If errors rise, traffic switches back automatically.
7. **Stop** the old release.

Steps 3 to 7 are the built-in blue/green deployment of ECS.

### Pages that are already open

A page opened before the switch still runs the old code, but its requests reach the new release. Two rules keep it working:

- **The API adds first and removes later**, like the database. The new release still accepts and answers requests from the previous one's pages.
- **A missing file is expected.** Each release has its own script files. If an open page cannot load one, the fan app reloads the page. The administration app asks first, so entered results are never lost.

## Going back

| When                     | How                                                                                                                                 | Takes                     |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| During the watching time | Traffic switches back to the old release, which is still running                                                                    | Seconds                   |
| Later                    | A person starts the **Go back** workflow and chooses a release. Its stored images are deployed again, without building or migrating | Minutes, without downtime |

- **Migrations are never reversed.** That could delete results entered since. The older release runs on the newer database.
- **The previous release always works.** Older ones work until a migration removes something they need.
- **The workflow refuses a release that is too old.** Each migration that removes something names the first release that no longer needs it.

## Migrations

A change that would break the previous release is spread over several releases. Renaming a column, for example:

| Release   | Migration                            | Code                                   |
| --------- | ------------------------------------ | -------------------------------------- |
| 1. Add    | Add the new column, empty            | Writes both columns, reads the old one |
| 2. Use    | Copy the old values in small batches | Writes both columns, reads the new one |
| 3. Stop   | Make the old column optional         | Uses only the new column               |
| 4. Remove | Drop the old column                  | Uses only the new column               |

The values are copied in release 2, not 1. While release 1 is being deployed, the release before it still writes only the old column, so an earlier copy would miss those rows.

Going back one release is safe at every point. Most changes, such as a new table or an optional column, need only one release.

The rules for writing them are in the [Python conventions](./4-python-conventions.md#migrations). Once there are two releases, the **Check** workflow also runs the previous release's API tests against the new schema.

## Workflows

| Workflow | Runs on                              | Does                                                                                                                                              |
| -------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Check    | Every pull request                   | Runs lint and unit tests of each part, as three jobs at the same time. Also fails if lint changed a file, because then the code was not formatted |
| Preview  | Pull requests from this repository   | Builds images, starts or updates the preview, and posts its address                                                                               |
| Clean up | Pull request closed, and every night | Deletes previews that are no longer needed, with their data                                                                                       |
| Release  | Merge to `main`                      | Builds images and deploys them to staging. After approval, deploys the same images to production                                                  |
| Go back  | Started by a person                  | Deploys an earlier release to staging or production                                                                                               |

Only **Check** is planned, once the code is on GitHub. It needs no access to AWS.

## Risks

| Risk                                                       | Response                                                                                                                                      |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Pull requests run code nobody has reviewed                 | Their server has no access to staging or production. Requests from outside contributors are checked, but never deployed                       |
| Previews show unfinished work to strangers                 | They are protected with a password and excluded from search engines                                                                           |
| A migration blocks visitors or breaks the previous release | The migration rules, a short lock timeout, and the previous release's tests                                                                   |
| A faulty release saves wrong data                          | Going back does not repair it. Standings can be recalculated from results, the change log shows what changed, and backups are the last resort |
| A deployment during a stage goes wrong                     | Production is not updated while a stage is in progress, except to fix a serious problem                                                       |

## What the project must support

| Preparation                                                                                                                                 | Built in      |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| Database address, passwords and public port come from settings, with defaults that work locally                                             | Step 2        |
| Demo mode: on locally, off elsewhere. Without it there are no demo accounts or seed data, and the system refuses default passwords (SEC-10) | Step 2        |
| A command that creates the first account, because there is no registration                                                                  | Step 2        |
| A separate `migrate` container, and migrations that follow the rules                                                                        | Step 2        |
| Several copies of the API can run at once                                                                                                   | Step 2        |
| Open pages survive a switch of releases                                                                                                     | Steps 4 and 5 |
| Ports and addresses between the containers come from settings, because containers in one unit share a network address                       | Step 8        |
| The gateway accepts the visitor's address and HTTPS state from the load balancer, and from nobody else (SEC-12)                             | Step 8        |

The steps are those in [Order of work](./4-plan.md#order-of-work).
