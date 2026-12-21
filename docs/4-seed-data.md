# Seed data

In demo mode, the first start fills the database with invented races, so the app is useful as soon as it opens. All riders, teams and results are invented (PRV-4). The places are real.

## What it contains

| Race                               | State                            | Shows                                                                                            |
| ---------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------ |
| Tour of the Three Lakes            | In progress, after 5 of 8 stages | Classifications, gaps and movement, with every result status                                     |
| Harbour Classic, this season       | Finished                         | A one-day race without classifications                                                           |
| Harbour Classic, next year         | Upcoming, with six of ten teams  | A race without results, linked to the previous one by a race series                              |
| Tour of the Three Lakes, next year | Draft                            | What organisers see before publishing, including what is still missing. The public cannot see it |
| Forest Hills Classic               | Upcoming                         | A race of the second organiser. The first organiser and the commissaire do not see it            |

Twelve teams of seven riders take part in the tour. Three of them also ride the Forest Hills Classic, so neither organiser can change them, only the administrator.

### Stages of the tour

| Stage  | Type                  | Results             | Worth a look                                                                                |
| ------ | --------------------- | ------------------- | ------------------------------------------------------------------------------------------- |
| 1      | Flat                  | Official            | The whole field gets the same time                                                          |
| 2      | Hilly                 | Official, corrected | A rider was disqualified after the results were confirmed                                   |
| 3      | Individual time trial | Official            | Times with hundredths of a second                                                           |
| 4      | Flat                  | Official            | Two penalties, and a rider who did not start                                                |
| 5      | Mountain              | Provisional         | Large gaps, and two riders outside the time limit. Ready to be confirmed by the commissaire |
| 6 to 8 | Hilly, mountain, flat | Upcoming            | Route, sprints and climbs                                                                   |

Stage 6 is the one to try the [simulation](./2-features.md#demo) with. The stages after it can follow, one at a time.

## Who works with what

| Demo account  | Works with                                             |
| ------------- | ------------------------------------------------------ |
| `admin`       | Everything                                             |
| `organiser`   | All races except the Forest Hills Classic              |
| `organiser2`  | The Forest Hills Classic, which has no commissaire yet |
| `commissaire` | The published races of `organiser`                     |

The passwords are in the [README](../README.md#demo-credentials).

## How it works

- **Dates follow the first start.** That day is the rest day between stages 5 and 6, so the next stage is always still ahead. The dates do not move afterwards.
- **It is added once.** Later starts find a race in the database and add nothing (OPS-1). To start again: `docker compose down --volumes`.
- **Everything goes through the services**, as if people had entered it. Rules are checked, standings are calculated, and the change log shows believable times.
- **Results follow from strengths.** Each rider has a role in the team, such as climber or sprinter, with a level for each kind of stage. Fixed random numbers add luck, so every installation shows the same results.
- **Changing it:** teams and riders are in `backend/app/seed/teams.py`, routes and incidents in `courses.py`.

## Why dates are relative

| Option                                | Effect                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Dates relative to the first start** | The tour is in progress whenever somebody first opens the app. Races can fall in an unusual season |
| Fixed dates                           | A normal racing calendar, but after a few weeks the tour would claim to be in progress in the past |
