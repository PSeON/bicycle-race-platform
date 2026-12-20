# Deployment

This document describes how the platform would run on Amazon Web Services (AWS) and be deployed from GitHub. Running it locally is covered in the [README](../README.md#getting-started), and growth beyond this setup in [Scaling and evolution](./3-scaling.md).

**Status: accepted as a design.** No deployment is planned, and nothing here has been run on AWS. The [preparation](#what-the-project-must-support) is part of the project, the rest is not.

## Environments

| Environment  | Deployed when                                | Database                             | Demo mode |
| ------------ | -------------------------------------------- | ------------------------------------ | --------- |
| Pull request | Opened or updated. Deleted when it is closed | Temporary container with seed data   | On        |
| Staging      | Merged to `main`                             | Amazon RDS, kept between deployments | Off       |
| Production   | A person approves it in GitHub               | Amazon RDS, with automatic backups   | Off       |

**Images are built once per commit** and tagged with it. Production receives exactly the images that were tested on staging. This is possible because the images contain no addresses, passwords or settings of an environment.

## Overview

```mermaid
flowchart LR
    GH[GitHub Actions<br/>check and build] --> ECR[(Amazon ECR<br/>images)]
    ECR --> PR[Pull request server<br/>one copy per request]
    ECR --> ST[Staging server]
    ECR -- after approval --> PROD[Production server]
    ST --> SDB[(RDS staging)]
    PROD --> PDB[(RDS production)]
```

- **Each server is an EC2 instance with Docker Compose**, running the same containers as on a developer's computer.
- **All pull requests share one server.** Each runs as its own Compose project, with its own network and database. A front server sends addresses such as `pr-42.preview.example.com` to the right copy.
- **GitHub gets short-lived access to AWS** through OpenID Connect (OIDC), so no AWS keys are stored there.
- **Servers are updated through AWS Systems Manager**, so no SSH port is open.
- **Passwords are kept in AWS Secrets Manager** and passed to the containers as settings.

## Why EC2

| Option                                                   | Benefit                                                                         | Problem                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **EC2 with Docker Compose, and RDS**                     | The same setup as tested locally. Copies for pull requests are simple and cheap | One server per environment: if it fails, that site is down                  |
| ECS Fargate, load balancer and RDS                       | No servers to maintain, easier to grow                                          | Much more to configure, and each pull request needs its own set of services |
| S3 and CloudFront for both applications, ECS for the API | Best for many viewers                                                           | Replaces the gateway, so production differs from what is tested locally     |

**Reconsider when** production needs more than one server. The images can move to ECS unchanged.

## Workflows

| Workflow | Runs on                              | Does                                                                                                                                              |
| -------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Check    | Every pull request                   | Runs lint and unit tests of each part, as three jobs at the same time. Also fails if lint changed a file, because then the code was not formatted |
| Preview  | Pull requests from this repository   | Builds images, starts or updates the copy, and posts its address                                                                                  |
| Clean up | Pull request closed, and every night | Deletes copies that are no longer needed, with their data                                                                                         |
| Release  | Merge to `main`                      | Builds images and updates staging. After approval, updates production                                                                             |

Only **Check** is planned, once the code is on GitHub. It needs no access to AWS.

## Risks

| Risk                                                         | Response                                                                                                                                           |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pull requests run code nobody has reviewed                   | Their server has no access to staging or production. Requests from outside contributors are checked, but never deployed                            |
| Previews show unfinished work to strangers                   | They are protected with a password and excluded from search engines                                                                                |
| Returning to an older version does not undo database changes | Migrations work with both the previous and the new version: add first, remove in a later release                                                   |
| Each deployment interrupts the site for a few seconds        | Accepted while the API [runs as one process](./3-architecture.md#why-the-simulation-runs-inside-the-api). Production is not updated during a stage |

## What the project must support

| Preparation                                                                                                                                 | Built in |
| ------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Database address, passwords and public port come from settings, with defaults that work locally                                             | Step 2   |
| Demo mode: on locally, off elsewhere. Without it there are no demo accounts or seed data, and the system refuses default passwords (SEC-10) | Step 2   |
| A command that creates the first account, because there is no registration                                                                  | Step 2   |
| HTTPS with automatic certificates when a domain name is set (SEC-12)                                                                        | Step 8   |
| A Compose file for servers, which gets images from a registry instead of building them                                                      | Step 8   |
| Deployment instructions in the README, marked as not tested on AWS                                                                          | Step 8   |

The steps are those in [Order of work](./4-plan.md#order-of-work).
