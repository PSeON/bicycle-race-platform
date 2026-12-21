# Domain modelling

This document defines the main concepts of a bicycle race, how they relate, and the rules that connect them. It covers the features in [Features](./2-features.md).

The definitions use TypeScript-like syntax to be precise and short. They are not source code: the backend is in Python, and database tables and the API belong in the architecture document.

Links are shown in both directions where one model is part of another or grouped by it. Both sides are the same relationship, not separate data, and say nothing about how it is stored.

## Principle

**Store what happened, calculate the rest.** Models under [Setup](#setup) and [Results](#results) are recorded. [Classifications](#classifications) are always calculated and never edited.

## Glossary

| Term             | Meaning                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------- |
| Race             | One race, held once, such as "Tour of Example 2026"                                                   |
| Race series      | A recurring event that groups its races, such as "Tour of Example". Optional                          |
| Stage race       | A race with several stages. Also called a tour                                                        |
| Classic          | A race with exactly one stage                                                                         |
| Stage            | One day's racing: flat, hilly, mountain or individual time trial                                      |
| Start list       | The riders entered in a race, each with a team and a start number                                     |
| Scoring location | A place on a stage where riders are ranked: an intermediate sprint, a categorised climb or the finish |
| Classification   | A ranking across stages: general, points, mountains or youth                                          |
| Gap              | The difference between a rider's total time and the leader's                                          |
| Time bonus       | Seconds taken off a rider's total time in the general classification                                  |
| Same-time group  | Riders who finish together and are given the same time                                                |

## Overview

```mermaid
erDiagram
    RACE_SERIES |o--o{ RACE : "groups"
    RACE ||--|{ STAGE : "consists of"
    RACE ||--o{ TEAM_ENTRY : "invites"
    TEAM ||--o{ TEAM_ENTRY : "takes part through"
    TEAM_ENTRY ||--o{ START_LIST_ENTRY : "fields"
    RIDER ||--o{ START_LIST_ENTRY : "rides as"
    STAGE ||--|{ SCORING_LOCATION : "has"
    STAGE ||--o| RESULT_SET : "produces"
    RESULT_SET ||--o{ STAGE_OUTCOME : "contains"
    RESULT_SET ||--o{ PASSAGE : "contains"
    RESULT_SET ||--o{ PENALTY : "contains"
    SCORING_LOCATION ||--o{ PASSAGE : "is ranked by"
    START_LIST_ENTRY ||--o{ STAGE_OUTCOME : "receives"
    START_LIST_ENTRY ||--o{ PASSAGE : "earns"
    START_LIST_ENTRY ||--o{ PENALTY : "receives"
```

A race can have no stages or teams while it is a draft, but not once it is published.

## Basic types

```ts
type DateTime = Date; // a moment in UTC; plain Date is a calendar day
type Seconds = number; // whole seconds, rounded down
type Hundredths = number; // 0 to 99
type Progress = 'upcoming' | 'in progress' | 'finished' | 'cancelled';
```

## Setup

Entered by organisers, each for their own races, or by the administrator.

```ts
// One race, held once: "Tour of Example 2026"
type Race = {
  name: string; // full public name, including the year
  series?: RaceSeries; // only if the race is part of a recurring event
  format: 'stage race' | 'classic'; // a classic has exactly one stage
  startDate: Date;
  endDate: Date;
  published: boolean; // false = draft, hidden from the public
  progress: Progress;
  youthBornOnOrAfter?: Date; // limit for the youth classification
  stages: Stage[]; // in order
  teams: TeamEntry[];
};

// Describes a recurring event: "Tour of Example"
type RaceSeries = {
  name: string;
  description?: string;
  races: Race[];
};

// A stage can start and finish in different cities, or even countries
type Stage = {
  race: Race;
  number: number;
  date: Date; // calendar day at the race
  startTime: DateTime; // individual time trials: when the first rider starts
  start: Place;
  finish: Place;
  distanceKm: number;
  type: 'flat' | 'hilly' | 'mountain' | 'individual time trial';
  progress: Progress;
  locations: ScoringLocation[]; // exactly one is the finish
  results?: ResultSet; // missing until results are recorded
};

type Place = {
  city: string; // or the nearest named place, such as a mountain pass
  country: string;
};

// A place on a stage where riders are ranked
type ScoringLocation = {
  stage: Stage;
  kind: 'finish' | 'sprint' | 'climb';
  name: string;
  km: number; // distance from the start
  climbCategory?: 'HC' | '1' | '2' | '3' | '4'; // climbs only, hardest first
  points: number[]; // by place; climbs count for mountains, others for points
  bonuses?: Seconds[]; // by place: finish 10, 6, 4; sprint 3, 2, 1; never for climbs
};

// Teams and riders exist independently of races
type Team = {
  name: string;
  code: string;
  country: string;
};

type Rider = {
  name: string;
  nationality: string;
  dateOfBirth: Date; // the public sees only the age, and none for an anonymous rider
};

// A team taking part in a race
type TeamEntry = {
  race: Race;
  team: Team;
  riders: StartListEntry[];
};

// A rider's place on the start list
type StartListEntry = {
  teamEntry: TeamEntry;
  rider: Rider; // at most once per race
  startNumber: number; // unique within the race
};
```

**Rules**

- A race can be linked to a series or unlinked at any time. Deleting a series unlinks its races and does not delete them.
- A race has its own name, and takes nothing from its series. Renaming a series does not change its races.
- Times are stored in UTC and shown in the viewer's local time zone, with their own date. No time zone is stored.
- Race and stage dates are calendar days at the race, so they are the same for every viewer.
- A race has no country of its own. Its countries are those of its stages.
- A rider who changes team later keeps earlier results with the old team, because the team is set per race.
- The bonuses shown are defaults, and organisers can change them.
- Individual time trials have no bonuses. Sprints can award bonuses only if the finish does, and at most three sprints per stage can.
- Climbs award only mountains points.
- A lower place never earns more points or bonuses than a higher one.
- Countries are three-letter codes, as in cycling results: FRA, NED, SUI.
- A stage's number follows from its start time, so two stages cannot start at the same moment.
- The finish is named after the finish city and lies at the stage's full distance.
- Teams and race series have unique names. Riders can share a name, but not also a date of birth.

**What can change, and when**

| Until                         | Organisers can                                                                                                                          |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| The race is published         | Change anything. The race's address follows its name                                                                                    |
| The first stage starts        | Change the format, add and remove stages, and edit the start list. At least one stage and one rider per team must remain once published |
| The stage starts              | Change its type                                                                                                                         |
| A sprint or climb has results | Remove it, or turn it into the other kind                                                                                               |
| Always                        | Change names, dates, places, points and bonuses, as long as the order of stages stays the same after the start                          |

**Deletion**

Anything can be deleted, also after publishing, because laws such as data protection rules can require it (PRV-6). Organisers delete their own races, and teams, riders and series that are in no race of another organiser. The administrator can delete everything. The effect depends on what is deleted:

| Deleted                                             | Effect                                                                                                                                   |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Race series                                         | Its races are unlinked and kept                                                                                                          |
| Race                                                | Removed with its stages, start list, results and standings. Its pages no longer exist                                                    |
| Team or rider on no start list, or only on drafts   | Removed, and taken off those start lists                                                                                                 |
| Team or rider on the start list of a published race | Becomes anonymous: shown as "Removed team" or "Removed rider", with no other details. Start numbers, results and standings stay the same |

- Anonymising cannot be undone, and also removes the details from earlier change log entries.
- Results stay because removing a rider would move every rider behind them, and change confirmed results for reasons that have nothing to do with the race.
- An anonymous rider keeps their places in every classification, including youth: only whether they were young enough is kept for each race. Their pages show no country or age.
- Deleting a race can also delete the teams and riders that are in no other race, which removes a test race in one step.
- Anonymous teams and riders do not count for unique names.

## Results

Entered by the commissaires chosen for the race, or by the administrator.

```ts
// Everything recorded for one stage, confirmed as a whole
type ResultSet = {
  stage: Stage;
  status: ResultStatus;
  lastChangedAt: DateTime;
  outcomes: StageOutcome[]; // one per rider still in the race, once the finish is recorded
  passages: Passage[];
  penalties: Penalty[];
};

type ResultStatus = 'provisional' | 'official' | 'official, corrected';

// One rider's result on a stage
type StageOutcome = {
  resultSet: ResultSet;
  rider: StartListEntry;
  outcome: Outcome;

  // Only for riders who finished
  position?: number; // independent of time
  recordedTime?: Seconds; // measured; missing if the rider could not cross the line
  awardedTime?: Seconds; // what counts; shared by a same-time group
  hundredths?: Hundredths; // individual time trials only, to break ties
};

type Outcome = 'finished' | 'did not start' | 'abandoned' | 'outside time limit' | 'disqualified';

// A rider's place at a sprint or climb
type Passage = {
  resultSet: ResultSet;
  location: ScoringLocation;
  rider: StartListEntry;
  place: number;
};

type Penalty = {
  resultSet: ResultSet;
  rider: StartListEntry;
  type: 'time' | 'points' | 'mountains';
  amount: number; // seconds or points
  reason: string;
};
```

**Outcomes**

- A rider who finished always has a position and an awarded time. Other riders have neither.
- Any outcome except "finished" removes the rider from all classifications from that stage on, and they cannot start the next stage. Standings after earlier stages keep the rider.

**Finish times**

- Position and time are independent. Riders in a same-time group share an awarded time but keep their own positions.
- The recorded and awarded times start out equal. The commissaire changes the awarded time for same-time groups and for riders held up by an incident near the finish.
- A rider who crashes close to the finish and cannot cross the line can still be placed last with the group's time.
- An awarded time is never before the winner's. It can be before that of the rider ahead, for example after an incident near the finish. In a time trial the times decide the order, so there every time is at or after the one ahead.
- Times are rounded down to whole seconds. Hundredths are kept only for individual time trials.

**Recording**

- Results can be recorded only once the stage is in progress.
- Sprints, climbs, non-starters and abandons can be saved during the stage.
- The finish is saved only when every rider still in the race has an outcome. A stage counts once its finish is recorded, so a partial finish would produce wrong standings.
- A finish can be recorded only once every earlier stage has its finish or is cancelled. Otherwise the standings would look complete but leave a stage out.
- Positions and places start at 1 and have no gaps or repetitions. A sprint or climb can list only the first riders.
- A rider with a place at a sprint or climb cannot be recorded as "did not start" on that stage.

**Confirmation**

- Results can be confirmed only once the stage is finished.
- A commissaire confirms the whole result set at once: finish, sprints, climbs and penalties.
- Changing anything in an official result set marks it as corrected.

## Statuses

Three separate statuses are easy to confuse:

| Status      | Belongs to     | Values                                        | Set by      |
| ----------- | -------------- | --------------------------------------------- | ----------- |
| Publication | Race           | Draft, published                              | Organiser   |
| Progress    | Race and stage | Upcoming, in progress, finished, cancelled    | Organiser   |
| Result      | Result set     | Provisional, official, official and corrected | Commissaire |

The administrator can set all three.

Starting the first stage also marks the race as in progress.

- Stages start in order: every earlier stage must be finished or cancelled.
- Only a stage or race that is not finished can be cancelled. Cancelling a race also cancels its remaining stages.
- A race can be finished once all its stages are finished or cancelled.
- A draft has no progress. Its stages cannot be started or cancelled, only removed.
- Progress never goes back.

The race simulation is the one exception to who sets progress: the demo commissaire or administrator starts it, and it marks the stage as in progress and then finished. The change log records these changes under whoever started it, as made by the simulation. It never confirms results.

## Classifications

Calculated by the system.

```ts
type ClassificationKind = 'general' | 'points' | 'mountains' | 'youth';

// The standings of one classification after one stage
type Standings = {
  kind: ClassificationKind;
  afterStage: Stage;
  status: ResultStatus; // the weakest status of the stages included
  rows: StandingsRow[];
};

type StandingsRow = {
  rank: number;
  rider: StartListEntry;
  score: number; // seconds or points
  gap: number; // difference from the leader
  movement?: number; // places gained since the previous stage that counted
};
```

### Calculation

```ts
general   = sum(awardedTime) - sum(bonuses) + sum(time penalties)     // lowest wins
points    = sum(finish and sprint points) - sum(points penalties)     // highest wins
mountains = sum(climb points) - sum(mountains penalties)              // highest wins
youth     = general, where dateOfBirth >= youthBornOnOrAfter          // lowest wins
```

- A stage counts once its finish results are recorded. Until then, sprint and climb results appear on the stage page but not in the classifications.
- Standings after a stage include that stage and all earlier ones, except cancelled stages.
- Standings are provisional if any of their stages is provisional, otherwise corrected if any is corrected, otherwise official.
- Movement compares a rider's rank with their rank after the previous stage that counted. Riders who have since left the race are still part of that earlier ranking.
- A time penalty changes only the general and youth classifications. The stage result stays as it was, with the penalty shown as a note.
- Points and mountains list only riders with more than zero points.
- A classic has a race result but no classifications.

### Breaking ties

Criteria are applied in order until the riders are separated.

| Classification    | 1                                                    | 2                                        | 3                          |
| ----------------- | ---------------------------------------------------- | ---------------------------------------- | -------------------------- |
| General and youth | Lowest sum of hundredths from individual time trials | Lowest sum of stage positions            | Position on the last stage |
| Points            | Most stage wins                                      | Most intermediate sprint wins            | General classification     |
| Mountains         | Most first places on climbs of the highest category  | The same for each lower category in turn | General classification     |

## Users

```ts
type User = {
  username: string; // unique, for signing in
  name: string;
  role: 'organiser' | 'commissaire' | 'admin'; // never changes
  isActive: boolean; // accounts are deactivated, not deleted
};

type RaceAccess = {
  race: Race;
  owner?: User; // an organiser or the administrator
  commissaires: User[]; // any number, also none
};
```

- There is at most one administrator.
- Only active users can become the owner or a commissaire of a race. Those deactivated later stay on it until they are replaced.
- Teams, riders and series have no owner. An organiser can change one only while no race of another organiser uses it.

## Change log

Never used in a calculation.

```ts
type ChangeLogEntry = {
  race?: Race; // missing if the change belongs to no race, such as a new series, or the race was deleted
  raceName?: string; // kept when the race is deleted
  at: DateTime;
  by: User;
  action: string; // "confirmed stage 4 results"
  oldValue?: unknown;
  newValue?: unknown;
};
```

A change that affects several races, such as renaming a team, is logged once in each of them. When a race is deleted, its entries stay with the race name, so the log still shows who deleted it.

## Worked example

Five riders, three stages. It covers time bonuses, a penalty, an abandon and a tie, and can become an automated test. Finish and sprint bonuses use the defaults.

| Rider | Stage 1 (flat) | Stage 2 (time trial) | Stage 3 (mountain) |
| ----- | -------------- | -------------------- | ------------------ |
| A     | 1st, 4:00:00   | 30:12.80             | 1st, 5:00:00       |
| B     | 2nd, 4:00:00   | 30:05.40             | 2nd, 5:00:00       |
| C     | 3rd, 4:00:00   | 30:20.10             | 3rd, 5:00:05       |
| D     | 4th, 4:00:00   | 30:01.30             | Abandoned          |
| E     | 5th, 4:00:30   | 30:30.00             | 4th, 5:01:00       |

On stage 3, the intermediate sprint is won by C, ahead of E and B. C also receives a 20-second penalty.

| Rank | After stage 2 | Total   | Gap  |
| ---- | ------------- | ------- | ---- |
| 1    | B             | 4:29:59 | -    |
| 2    | D             | 4:30:01 | 0:02 |
| 3    | A             | 4:30:02 | 0:03 |
| 4    | C             | 4:30:16 | 0:17 |
| 5    | E             | 4:31:00 | 1:01 |

| Rank | After stage 3 | Total   | Gap  | Movement |
| ---- | ------------- | ------- | ---- | -------- |
| 1    | B             | 9:29:52 | -    | 0        |
| 2    | A             | 9:29:52 | 0:00 | Up 1     |
| 3    | C             | 9:30:34 | 0:42 | Up 1     |
| 4    | E             | 9:31:58 | 2:06 | Up 1     |

A and B have the same total. B leads because B's time trial had fewer hundredths of a second: 40 against 80.

## Edge cases

| Situation                                             | What happens                                                                                                                                        |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| A stage is cancelled                                  | It counts for nothing and does not stop standings becoming official. Riders who leave do not start the next stage                                   |
| An early stage is corrected after later stages        | All later standings are recalculated. Later result sets keep their own status                                                                       |
| A rider scores at a sprint, then abandons             | The sprint order still shows the rider, but they leave the classifications                                                                          |
| The leader of a classification abandons               | The next rider leads                                                                                                                                |
| A rider is disqualified after the stage was confirmed | The result set becomes corrected, and the standings change from that stage on                                                                       |
| A rider is disqualified from an earlier stage         | Their later results stay on record, but the calculation ignores them. Other riders move up on those stages only if a commissaire corrects them      |
| An abandon is withdrawn after later stages            | The rider gets "did not start" on the next recorded stage, so every finish stays complete. If they did take part, a commissaire corrects that stage |

**Why a withdrawn abandon adds "did not start".** Without it, the finishes of later stages would no longer cover every rider in the race:

| Option                                                 | Effect                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| **Record "did not start" on the next recorded stage**  | Every finish stays complete. The commissaire may need to correct that stage too |
| Reject the change until the later stages are corrected | Cannot work: those stages reject the rider, who still counts as out of the race |
| Change several stages in one save                      | Most exact, but needs its own screen for a rare case                            |

The cost is that a "did not start" can be wrong until someone corrects it, and that an official later stage becomes marked as corrected.

## UCI regulations

Checked in December 2026 against [Part 2, Road Races](https://jcf.or.jp/wp2012/wp-content/plugins/download-monitor/download.php?id=3792), in the 2026 English and Japanese edition published by the Japanese federation.

| Topic                                            | Article            |
| ------------------------------------------------ | ------------------ |
| Same time for a group                            | 2.3.040            |
| Rounding down to whole seconds                   | 2.3.041            |
| Ties in the general classification               | 2.6.015            |
| Ties in the points and mountains classifications | 2.6.017            |
| Time bonuses                                     | 2.6.019 to 2.6.021 |
| Incidents in the last three kilometres           | 2.6.027            |
| Time limit                                       | 2.6.032            |
| Penalties in stage races                         | 2.12.007 bis       |

**Where the model is simpler than the rules**

- Commissaires may also apply a penalty to the stage result. The model applies it only to classifications.
- Riders outside the time limit can exceptionally be allowed to continue, losing their points. The model always removes them.
- The commissaire decides who is outside the time limit. The system does not calculate it.

**Not confirmed by the regulations**

- Article 2.3.040 does not say how large a gap splits a group. Secondary sources describe one second as standard, and three seconds on stages expected to end in a bunch sprint. The threshold is therefore a choice for the commissaire.
