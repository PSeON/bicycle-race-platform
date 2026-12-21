# User flows

This document describes the steps users take to complete their main tasks. It builds on the needs in [Target audiences](./2-target-audiences.md), the scope in [Features](./2-features.md) and the rules in [Domain modelling](./2-domain-modelling.md), which take precedence if they disagree. Codes such as UI-12 refer to [Core design requirements](./2-core-requirements.md).

## Summary

| Flow                                                           | Who                      | Outcome                                                       | Priority |
| -------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------- | -------- |
| [1. Set up and publish a race](#1-set-up-and-publish-a-race)   | Organiser                | The race is visible to the public                             | Must     |
| [2. Run a race day](#2-run-a-race-day)                         | Organiser                | Race and stage status match reality                           | Must     |
| [3. Record and confirm results](#3-record-and-confirm-results) | Commissaire              | Official results and updated standings                        | Must     |
| [4. Correct a result](#4-correct-a-result)                     | Commissaire              | Corrected results, clearly marked                             | Must     |
| [5. Follow a race](#5-follow-a-race)                           | Fan                      | Knows who leads, by how much and what changed                 | Must     |
| [6. Check a team or a fact](#6-check-a-team-or-a-fact)         | Team staff, media        | Finds riders' standings or a citable result                   | Must     |
| [7. Review changes](#7-review-changes)                         | Everyone who signs in    | Knows who changed what, and when                              | Must     |
| [8. Watch a simulated stage](#8-watch-a-simulated-stage)       | Anyone trying the demo   | Sees a race unfold without entering data                      | Should   |
| [9. Delete data](#9-delete-data)                               | Organiser                | Data is gone from public pages, personal data from everywhere | Must     |
| [10. Manage users](#10-manage-users)                           | Administrator, organiser | The right people can work with each race                      | Must     |

Flows 1, 2, 3 and 5 form the main chain:

```mermaid
sequenceDiagram
    actor O as Organiser
    actor C as Commissaire
    participant P as Platform
    actor F as Fan
    O->>P: Set up and publish the race
    P-->>F: Race, stages and start list
    O->>P: Start the stage
    C->>P: Record sprints and climbs
    P-->>F: Shown on the stage page
    C->>P: Record the finish
    P->>P: Recalculate classifications
    P-->>F: Provisional results and standings
    O->>P: Finish the stage
    C->>P: Confirm the results
    P-->>F: Official results and standings
```

## Signing in

Public pages need no account. Organisers and commissaires sign in from a link on any page. Organisers see the races they own, including drafts, and the lists of series, teams, riders and commissaires. Commissaires see the published races they are chosen for. The administrator sees everything.

Someone who signs in with a password that another person gave them must first choose their own (SEC-15). Later they can change it with Change password at the top.

Each role sees only the actions it can take, and the server checks every request (SEC-1). If a session expires, the user signs in again and returns to the same page.

## 1. Set up and publish a race

**Starts when:** an organiser has a race to announce.

1. Create a race: name, format and dates. Optionally link it to a race series. It is saved as a draft.
2. Add stages: date, start time, start and finish, distance and type. A classic has one stage, so there is no stage list to manage.
3. Add sprints and climbs to each stage. Points and bonuses are filled in with defaults, which the organiser can change.
4. Add teams, then their riders, and give each rider a start number.
5. Review the race. Anything that prevents publishing is listed, with a link to the place to fix it.
6. Publish. A confirmation explains that the race becomes visible to everyone (UI-12).

Steps 2 to 4 can be done in any order and over several visits.

**When something goes wrong**

| Situation                                               | What the user sees                                       |
| ------------------------------------------------------- | -------------------------------------------------------- |
| A start number is already used                          | An error next to the number, naming the rider who has it |
| A rider is already in another team in this race         | An error next to the rider, naming that team             |
| There are no stages or no start list                    | Publishing is unavailable, with the missing item listed  |
| Someone opens the address of a draft without signing in | The same "not found" page as for a missing race (SEC-2)  |

## 2. Run a race day

**Starts when:** a stage is about to begin.

1. Open the race and go to today's stage.
2. Mark the stage as in progress. On the first stage, a confirmation explains that this locks the start list.
3. When the last rider has finished, mark the stage as finished.
4. After the last stage, mark the race as finished.

Starting the first stage also marks the race as in progress.

**Variations**

- **Late withdrawal.** Before the first stage starts, the organiser edits the start list. Afterwards, the commissaire records a non-start or an abandon.
- **Cancelled stage.** The organiser cancels it. A confirmation explains that the stage will not count towards any classification. Its page stays available and shows that it was cancelled.

Finishing a stage does not make its results official. Only a commissaire can do that.

## 3. Record and confirm results

**Starts when:** a stage is in progress. Results can be confirmed only once it is finished. This is the flow with the most time pressure, so it must work with only a keyboard (UI-10).

```mermaid
flowchart TD
    A[Open the stage] --> B[Record non-starters, sprints,<br/>climbs and abandons]
    B --> C[Enter the finish order and times]
    C --> D[Set same-time groups and<br/>outcomes of other riders]
    D --> E{Valid?}
    E -- No --> F[Show errors next to the fields,<br/>keep the entered data]
    F --> D
    E -- Yes --> G[Save: provisional,<br/>standings recalculated]
    G --> H[Check results and add penalties]
    H --> I{Correct?}
    I -- No --> C
    I -- Yes --> J[Confirm: official]
```

1. Open the stage from the list of races.
2. During the stage, record non-starters, abandons, and the order at each sprint and climb. Each save appears on the public stage page, but standings do not change yet.
3. Enter start numbers in finish order. The rider's name and team appear at once, so a mistyped number is easy to notice.
4. Enter times. Riders in a same-time group get one awarded time and keep their own positions. Individual time trials also take hundredths of a second.
   - A full time, such as `4:12:08`, is the rider's recorded and awarded time.
   - `+33` or `+1:05` is a gap behind the winner.
   - `=` gives the time of the rider above, and joins their group. `=4:12:10` joins the group but keeps the rider's own recorded time.
   - Enter moves from the number to the time, then to the next row. Alt+↑ and Alt+↓ move a rider up or down, and the times stay in place. Ctrl+S saves.
5. Mark riders who finished outside the time limit or were disqualified.
6. Save. Results become public as provisional, and all classifications are recalculated.
7. Check the results and the new standings. Add time, points or mountains penalties, each with a reason.
8. Once the organiser has marked the stage as finished, confirm. A confirmation states that the finish, sprints, climbs and penalties all become official together.

```text
┌─────────────────────────────────────────────────────────────┐
│ Tour of Example 2026 › Stage 3 › Results      [Provisional] │
│ [Stage 3 ▾]                              [Confirm results…] │
├─────────────────────────────────────────────────────────────┤
│ [Finish]  Sprint: Oakford  Climb: High Pass                 │
│           Out of the race  Penalties                        │
│                                                             │
│ Pos  No.   Rider             Time        Gap                │
│ 1    [11]  Rider A   ALP     [5:00:00]   –      ┐ same time │
│ 2    [21]  Rider B   BRV     [=      ]   +0:00  ┘           │
│ 3    [31]  Rider C   CDR     [5:00:05]   +0:05              │
│ 4    [51]  Rider E   ELM     [+1:00  ]   +1:00              │
│ 5    [__]                                                   │
│ Every rider has an outcome.                                 │
│                                                             │
│ Riders without a finish                                     │
│ No. 41  Rider D   DLT   [Abandoned ▾]                       │
│                                                             │
│ Unsaved changes                        [Discard]  [Save]    │
└─────────────────────────────────────────────────────────────┘
```

**When something goes wrong**

| Situation                                                                        | What the user sees                                                                 |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A start number is entered twice                                                  | An error next to the second entry                                                  |
| A start number is not on the start list, or the rider has already left the race  | An error next to the number, with the reason                                       |
| A time is before the winner's, or in a time trial before that of the rider above | An error next to the time                                                          |
| Some riders have no outcome                                                      | A list of the missing riders. The finish cannot be saved until each has an outcome |
| Another commissaire changed the same results                                     | _Should:_ a warning before anything is overwritten (INT-4)                         |
| The user leaves with unsaved changes                                             | _Should:_ a warning (UI-13)                                                        |

## 4. Correct a result

**Starts when:** a decision is revised or a mistake is found, even several stages later.

1. Open the stage and change the finish, a sprint, a climb, an outcome or a penalty.
2. Save. If the results are official, a confirmation explains that they will be marked as corrected and that later standings may change (UI-12).
3. The system recalculates every classification from the beginning of the race.
4. Viewers see "Official, corrected" with the time of the last change.

Provisional results stay provisional when changed. Corrected results need no second confirmation. Later stages keep their own result status, but standings that include the corrected stage show the correction, unless any stage they include is still provisional.

If an abandon is withdrawn and later stages are already recorded, the confirmation also says that the rider will be marked as "did not start" on the next one. The change log records both changes.

**Example:** a rider is disqualified from stage 3 after stage 5. They leave every classification from stage 3 on, and standings after stage 2 still include them.

## 5. Follow a race

**Starts when:** a fan opens the app, or follows a link to a stage.

```mermaid
flowchart LR
    L[Races] --> R[Race]
    X[Search engine or<br/>shared link] --> S[Stage]
    R --> S
    S --> R
    R --> C[Classifications]
    S --> C
    C --> P[Rider]
    S --> P
    P --> T[Team]
    C --> T
    R --> O[Other races<br/>in the series]
```

1. Open **Races** and see current races first, with their leader, then upcoming and finished ones.
2. Open a **race** and see the current or latest stage, who leads and by how much.
3. Open the **stage** for its finish, sprints, climbs, abandons and penalties.
4. Open the **classifications** to see gaps and how many places each rider moved. Choose an earlier stage to see the standings at that point.
5. Open a **rider** or **team** from any name.

Until the race is over, pages update without a reload and keep the reader's place (UI-6). A saved result appears within 10 seconds (PRF-2).

```text
┌──────────────────────────────┐
│ Tour of Example 2026         │
│ In progress · after stage 3  │
├──────────────────────────────┤
│ STAGE 3 · Mountain           │
│ 1  Rider A           5:00:00 │
│ 2  Rider B              0:00 │
│ 3  Rider C              0:05 │
│ [Provisional]   Full result ›│
├──────────────────────────────┤
│ GENERAL        [Provisional] │
│ 1  Rider B   =       9:29:52 │
│ 2  Rider A   Up 1       0:00 │
│ 3  Rider C   Up 1       0:42 │
│ Points · Mountains · All ›   │
├──────────────────────────────┤
│ STAGES                       │
│ 1  Flat         Finished   › │
│ 2  Time trial   Finished   › │
│ 3  Mountain     Finished   › │
│ 4  Hilly        Upcoming   › │
└──────────────────────────────┘
```

The figures come from the [worked example](./2-domain-modelling.md#worked-example).

**Variations**

- **Classic.** The race page shows the race result directly, with no stage list or classifications.
- **Upcoming stage.** The page shows the route details and start time, and explains that there are no results yet.
- **Stage in progress.** Sprints and climbs appear as they are recorded. Standings are still those after the previous stage, and are labelled that way.
- **Connection lost.** The page keeps the last data. _Should:_ it also shows how old the data is (UI-7).

## 6. Check a team or a fact

Team staff and media use the same public pages as fans.

**Team staff**

1. Open the team from the race or from any of its riders.
2. See all its riders' positions and gaps in one place, including those who left the race.
3. Open a classification to compare them with rivals.

**Media**

1. Open a stage, rider or classification from a saved link.
2. Check the result status, and when it last changed if it was corrected.
3. Share the page address, which stays the same unless the race is deleted.

## 7. Review changes

**Starts when:** someone who works on a race wants to know why something changed.

1. Open the change log of a race, or of everything, which shows the newest entries first.
2. Find the entry, and see who made the change, when, and the old and new values.

The log cannot be edited and is not visible to the public. Viewers see only the corrected marker and its time. Entries of a deleted race stay in the log of everything, with the race name.

## 8. Watch a simulated stage

_Should._ This lets someone trying the demo see the product working without entering a full stage by hand.

1. Sign in as the demo commissaire and open the seeded race in progress.
2. Open the results of the next stage and choose **Simulate stage…**. Only the demo commissaire and the demo administrator can do this, because it records invented results.
3. Open the public race page in another window.
4. Watch sprints and climbs appear, then the finish and the new standings. The stage takes about two minutes.
5. Return to the stage, check the provisional results and confirm them, as in [flow 3](#3-record-and-confirm-results).

The simulation stops at provisional results, so that a person makes the final decision. It marks the stage as in progress and then finished by itself, so there is no need to switch to the organiser account. These changes appear in the change log, marked as made by the simulation.

While it runs, the results cannot be edited on the screen. If they are changed in another way, the simulation stops and the commissaire enters the rest.

## 9. Delete data

**Starts when:** an organiser wants to remove test data, such as a race tried out on staging, or a rider asks for their data to be removed.

1. Open the list of races, series, teams or riders, and select one or more items.
2. Choose Delete. The confirmation states the effect of each item (UI-12):
   - Removed, with everything inside it for a race.
   - Anonymous, for a team or rider with results in a published race. Results and standings stay the same.
3. When deleting a race, choose whether to also delete its teams and riders that are in no other race.
4. If anything is published, type the race or item name to confirm, or the number of items when several are selected.

Deleted pages show "not found" to the public. The change log records who deleted what, and the deleted personal data is removed from earlier entries too.

**When something goes wrong**

| Situation                                                      | What the user sees                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Someone else changed or deleted an item first                  | The confirmation lists it, and the other items are still deleted                      |
| A commissaire opens the list                                   | No checkboxes or Delete button, because commissaires cannot delete                    |
| A team, rider or series is also in a race of another organiser | Its checkbox is disabled, and its form says that only the administrator can change it |

## 10. Manage users

**Starts when:** a new organiser or commissaire joins, or somebody leaves.

1. Open Users and choose New. Enter the name, a username and a first password. The administrator also chooses the role. Organisers can add only commissaires.
2. Give the person their username and first password. The app sends no messages.
3. They sign in, and must choose their own password.
4. On the Details tab of a race, its owner or the administrator chooses the commissaires. The race then appears in their list, once it is published.

The administrator can also:

- reset a password, which signs the user out and makes them choose a new one again;
- deactivate an account when somebody leaves, and reactivate it later;
- hand a race over to another organiser, on its Details tab.

**When something goes wrong**

| Situation                                                | What the user sees                                                                |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| The username is taken                                    | A message next to the field                                                       |
| Somebody opens a race they have no access to             | The same "not found" page as for a missing race (SEC-14)                          |
| A commissaire is removed from a race during a simulation | The simulation stops, and the results stay as they are                            |
| The administrator forgets their password                 | It is reset on the server with a command, described in the [README](../README.md) |
