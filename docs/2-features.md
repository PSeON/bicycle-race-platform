# Features

This document describes what the platform does, what belongs in the MVP, and what was left out and why. It builds on the needs in [Target audiences](./2-target-audiences.md) and the findings in [Competitors](./2-competitors.md).

## Summary

The MVP covers one complete flow: an organiser sets up and publishes a race, a commissaire records and confirms results, and fans follow the standings.

| Area            | Must                                                                      | Should                     |
| --------------- | ------------------------------------------------------------------------- | -------------------------- |
| Race setup      | Races, stages, teams, start lists, publishing, status, deletion           | -                          |
| Results         | Finishes, sprints, climbs, abandons, penalties, confirmation, corrections | -                          |
| Classifications | General, points, mountains                                                | Youth                      |
| Change log      | Record and view all changes                                               | -                          |
| Public pages    | Races, stages, classifications, riders, teams                             | -                          |
| Users           | Accounts for three roles, race owners, assigned commissaires, passwords   | -                          |
| Demo            | Seed data, demo accounts                                                  | Simulated race in progress |

**Must** features make the flow complete, and the MVP is not finished without them. **Should** features came next: the youth classification and the simulated race. All of them are built.

## Race setup

For organisers.

- Create a race as a one-day classic or a stage race, optionally linked to a race series. A classic has exactly one stage, so both formats share one setup flow.
- Define each stage: date, start time, start and finish (city and country), distance, type, intermediate sprints and categorised climbs. Types are flat, hilly, mountain and individual time trial.
- Set the points and time bonuses awarded at finishes, sprints and climbs, starting from sensible defaults.
- Add teams and riders, and give each rider a start number.
- Publish the race. Until then it is a draft that the public cannot see.
- Update race and stage status: upcoming, in progress, finished or cancelled.
- Delete races, series, teams and riders, for example test data or a rider who asks for their data to be removed.

**Rules**

- Start numbers are unique within a race, and a rider can be on only one team in it.
- A race can be published only when it has at least one stage and a start list.
- Starting the first stage also marks the race as in progress.
- The start list is locked once the first stage starts. Later changes are recorded as non-starts or abandons.
- A cancelled stage does not count towards any classification.
- Anything can be deleted, also after publishing. A team or rider with results in a published race becomes anonymous instead, so that standings do not change. The rules are in [Domain modelling](./2-domain-modelling.md#setup).

## Results

For commissaires.

- Record the finish order and times of a stage, including groups of riders given the same time.
- Record the order of riders at each intermediate sprint and categorised climb.
- Record non-starters, abandons, riders outside the time limit and disqualifications.
- Add time or points penalties, with a reason.
- Confirm a stage's results as official.
- Correct any result, before or after confirmation.

**Rules**

- Results can be recorded once the stage is in progress, and confirmed once it is finished.
- A finish can be saved only when every rider still in the race has an outcome. Sprints, climbs, non-starters and abandons can be saved earlier, during the stage.

**Result status**

| Status              | Meaning                                                            | Set by                                            |
| ------------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| Provisional         | Recorded, but not yet confirmed                                    | Automatically, when results are recorded          |
| Official            | Checked and confirmed                                              | Commissaire                                       |
| Official, corrected | Changed after confirmation, shown with the time of the last change | Automatically, when an official result is changed |

A corrected result stays official, because the commissaire who changes it also has the authority to confirm it.

## Change log

For everyone who signs in. The administrator sees all entries. Organisers see those of their own races, and their own changes that belong to no race. Commissaires see those of the races they are chosen for.

- Record every change to race setup, race and stage status, results and penalties, including publishing and confirming.
- Show each entry with who made the change, when, what changed, and the old and new values.
- View the log of a race, or of everything, newest first.

**Rules**

- Entries are added automatically and cannot be edited or deleted in the app. Deleting a rider or team also removes their details from earlier entries.
- The public cannot see the log. Viewers see only the corrected marker and the time of the last change.

## Users

For the administrator and organisers.

- One administrator adds organisers and commissaires. Organisers can add commissaires.
- Each race has one owner, the organiser who created it. The administrator can hand it over to another organiser.
- The owner chooses the commissaires of a race from all active ones.
- The administrator can rename users, reset passwords, and deactivate and reactivate accounts.
- Everyone can change their own password.

**Rules**

- Organisers see and change only races they own. Commissaires see only published races they are chosen for. A race someone may not see looks like a missing one.
- The administrator can do everything in every race, including recording, confirming and correcting results. The change log names them.
- Teams, riders and series are shared, so every organiser sees and can use all of them. An organiser can change or delete one only while it is in no race of another organiser. Otherwise only the administrator can.
- A new user gets a first password from whoever adds them, and must choose their own before doing anything else.
- Accounts are deactivated, not deleted, so the change log keeps naming who made each change. Deactivating signs the user out at once.
- A user's role and username do not change.

## Classifications

Calculated by the system from recorded results and penalties, and never edited by hand. Every change recalculates all of them from the beginning of the race.

| Classification | Based on                                                         | Priority |
| -------------- | ---------------------------------------------------------------- | -------- |
| General        | Total time, including time bonuses and penalties                 | Must     |
| Points         | Points won at finishes and intermediate sprints, minus penalties | Must     |
| Mountains      | Points won at categorised climbs, minus penalties                | Must     |
| Youth          | General classification, limited to young riders                  | Should   |

**Rules**

- A rider who abandons, does not start, finishes outside the time limit or is disqualified leaves all classifications from that stage on.
- A classification is official only when every stage it includes is official. Otherwise it is provisional.
- Each rider's movement since the previous stage is calculated for every classification.
- One-day classics show only the race result, without classifications.

Tie-breaking and same-time groups follow the rules in [Domain modelling](./2-domain-modelling.md), which were checked against the UCI regulations.

## Public pages

For fans, team staff and media. No account is needed, and every page has its own link and works on a phone.

- **Races:** current, upcoming and finished races.
- **Race:** the current or latest stage, who leads and by how much, the list of stages, and links to other races in the same series, if any.
- **Stage:** details, finish results, sprints, climbs, abandons and penalties.
- **Classifications:** standings after any stage, with time gaps and each rider's movement.
- **Rider:** stage results and current positions.
- **Team:** all of the team's riders, with their positions and gaps, in one place.

**Rules**

- Every result and classification shows its status: provisional, official, or official and corrected.
- Pages of a race that is not over update without a manual reload.
- The list of races names the current leader, or the winner of a finished race.
- Cycling terms have short explanations for casual viewers.

## Demo

- **Seed data:** a stage race in progress with several completed stages, a finished one-day classic and its upcoming race for the next year, linked as one race series, with realistic but invented teams and riders. A draft of next year's stage race shows organisers what is missing before publishing.
- **Demo accounts:** the administrator, two organisers with races of their own, and a commissaire who is chosen for the races of the first organiser.
- **Simulated race (should):** plays out the next stage step by step, from intermediate sprints and climbs to the finish. It takes about two minutes and records results the same way a commissaire does, so it shows the real product rather than a separate demo mode. The demo commissaire or the demo administrator starts it. Other accounts cannot, so invented results never reach a real race. It updates the stage status itself, and leaves the results provisional for the commissaire to confirm.

## Left out of the MVP

| Feature                                    | Reason                                                                                                            |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Live GPS tracking                          | Needs hardware and live data. Covered as design only                                                              |
| Timing hardware and photo finish           | Existing tools do this well. Results are entered by hand                                                          |
| Team classification and team time trials   | Each needs its own rules, and the main flow works without them                                                    |
| Features for team staff and media          | The public pages cover their main needs                                                                           |
| Suggested same-time groups                 | Typing `=` already gives a rider the time of the one ahead, and the choice of gap rule stays with the commissaire |
| Data import and export                     | Seed data and manual entry are enough to show the flow                                                            |
| Self-registration and invitations by email | Accounts are added by someone who knows the person. Email needs an external service                               |
| Recovering a forgotten password            | Needs email. The administrator resets it instead                                                                  |
| Several owners of one race                 | One owner keeps the rules simple. The administrator can also run every race                                       |
| Content management (CMS) for fan pages     | No time. Fan pages show only tables, lists and numbers, without race reports, photos, or rider and team profiles  |
| Notifications                              | Viewers can see the latest state on the pages                                                                     |
| Historical statistics                      | Established products are far ahead                                                                                |
| Fantasy games, betting and amateur events  | Outside the product's purpose                                                                                     |

If the product continues, the first additions should be the team classification and start list import for organisers.
