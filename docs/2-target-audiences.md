# Target audiences

This document describes who the platform is for, what each group needs, and which groups the MVP puts first. The features that meet these needs are described in [Features](./2-features.md).

## Summary

| Audience     | Main goal                                   | Uses the platform to | MVP priority |
| ------------ | ------------------------------------------- | -------------------- | ------------ |
| Fans         | Follow a race and understand who is winning | View                 | Primary      |
| Commissaires | Produce correct official results            | Manage               | Primary      |
| Organisers   | Set up and run a race                       | Manage               | Primary      |
| Team staff   | Know where their riders stand               | View                 | Secondary    |
| Media        | Report accurate facts quickly               | View                 | Secondary    |

The three primary audiences form a complete chain: organisers set up the race, commissaires record what happened, and fans see the outcome. Without any one of them, the product does not work from start to finish.

Team staff and media mostly need the same information as fans. The MVP serves them through the same public pages, without features of their own.

## Primary audiences

### Fans

People who follow races, from casual viewers to enthusiasts. We expect them to be the largest group, often using a phone while watching the race elsewhere.

**Key needs**

- See the current state of a race at a glance: which stage is on, who leads and by how much.
- Understand each classification, and how the latest stage changed it.
- Look up a stage, a rider or a team without knowing the race in detail.
- Follow one-day classics as easily as multi-stage tours, without irrelevant stage or overall standings.

**What this means for the product**

- Viewing requires no account.
- Pages work well on small screens.
- Cycling terms and time gaps are presented so that a casual viewer can follow them.

### Commissaires

The officials who apply the rules of the race and confirm its results. They work under time pressure after each finish, and their mistakes are visible to everyone.

**Key needs**

- Record finish results quickly, including groups of riders given the same time.
- Record the order of riders at intermediate sprints and categorised climbs, which the points and mountains classifications depend on.
- Record abandons, non-starters, disqualifications and penalties.
- Trust that classifications and time gaps are recalculated correctly after every change.
- Correct a result after it has been entered, since decisions can be revised.
- Confirm a stage's results as official once they have been checked.

**What this means for the product**

- Correct calculation matters more than any other quality of the system.
- Classifications are derived from recorded results and penalties, never edited by hand.
- Results are visible to viewers as provisional as soon as they are recorded, and become official only when a commissaire confirms them.
- Viewers can tell provisional results from official ones.
- Correcting official results marks them as corrected and shows when they last changed.

### Organisers

The people who plan and run a race. Most of their work in the platform happens before the start, and they are responsible for the race information being complete.

**Key needs**

- Create a race, either a one-day classic or a tour with several stages.
- Define stages: date, route, distance, type, and any intermediate sprints and categorised climbs.
- Manage the participating teams and the start list.
- Publish the race when its information is ready for the public.
- Keep the race and stage status up to date: upcoming, in progress, finished or cancelled.

**What this means for the product**

- One setup flow covers both race formats.
- Mistakes such as duplicate start numbers are caught during setup, not on race day.
- A race is a draft, hidden from the public, until an organiser publishes it.
- Race and stage status is separate from result status: organisers control the first, commissaires the second. The only exception is the demo's race simulation, which a commissaire starts and which updates the stage status itself.

## Secondary audiences

### Team staff

Sports directors, coaches and other staff who make tactical decisions for their riders.

**Key needs**

- See all of their riders' positions and gaps in one place.
- Compare their riders with direct rivals.
- Learn about penalties and abandons promptly.

**In the MVP:** served by the public team, rider and classification pages. Private team data and tactical tools are not included.

### Media

Journalists, commentators and editors who report on races.

**Key needs**

- Get accurate results and gaps as soon as they are available.
- Know whether a result is official, and whether it has been corrected.
- Link directly to a specific stage, rider or classification.

**In the MVP:** served by the public pages. Accreditation, press material and data exports are not included.

## Out of scope

- **Riders as users.** Riders are central to the data, but the public pages already show their results, and team staff cover their needs during a race.
- **Participants in amateur events.** Registration, payments and personal timing are a different product.
- **Governing bodies.** Licensing, rankings across seasons and compliance reporting go beyond managing individual races.
- **Betting and fantasy games.** They depend on race data but have needs unrelated to running or following a race.

## Access levels

The audiences map to three levels of access. A fourth is for the one person who manages the platform:

| Access level       | Audiences                        | Can do                                                                                                                                                                                 |
| ------------------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public, no account | Fans, team staff, media          | View all published race information                                                                                                                                                    |
| Organiser          | Organisers                       | In their own races: set up, publish and manage races, stages, teams and start lists; update race and stage status; choose the commissaires; view the change log. Also add commissaires |
| Commissaire        | Commissaires                     | In the races they are chosen for: record, confirm and correct results, including intermediate sprints and climbs, abandons and penalties; view the change log                          |
| Administrator      | One person who runs the platform | Everything in every race, including results; add and deactivate users, reset passwords, hand races over to another organiser                                                           |

Organisers and commissaires have separate roles because the people who run a race should not decide its results. The administrator is the exception, so that a race is never stuck when somebody is unavailable. The change log shows everything they do.

## When needs conflict

When audiences need different things, the platform follows this order:

1. **Correct results come first.** A slightly later correct result is better than a fast wrong one.
2. **Clarity for fans comes before detail for experts.** Detail is available but does not crowd the main view.
3. **Completing the primary audiences' flows comes before adding features for secondary ones.**
