# Competitor analysis

This document describes the products our audiences can already use, what they do well, and what that means for the platform. The audiences are defined in [Target audiences](./2-1-target-audiences.md).

Researched in December 2026 from public pages: vendor sites, app store listings and search results. No product was used hands-on. "Not found" means the reviewed sources did not mention a capability, not that it is missing.

## Summary

The products fall into two groups that rarely meet:

- **Fan products** show results, but do not let anyone run a race.
- **Timing and scoring tools** produce results, but are built for timing staff, not viewers.

The opportunity is to connect the two: an organiser sets up a race, a commissaire records what happened, and fans immediately see clear standings that state whether they are official.

We should not compete on historical data, GPS tracking or timing hardware. Established products are far ahead there, and none of it is needed for our primary flow.

## Fan products

| Product                                                          | What it offers                                                                                                                                                                                                 | Price                                                                                                | Relevance to us                       |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------- |
| [ProCyclingStats](https://www.procyclingstats.com)               | Results, start lists and statistics; a [virtual general classification](https://www.procyclingstats.com/race/tour-de-france/2026/stage-4/live/virtual-gc) with time gaps and movement against the official one | Not checked                                                                                          | Reference for depth of data           |
| [FirstCycling](https://firstcycling.com)                         | Results, rankings, statistics, transfers, fantasy, a new live race view                                                                                                                                        | [Subscription mentioned](https://apps.apple.com/de/app/firstcycling/id1522001844) in its app listing | Closest to a general results site     |
| [Tour de France app](https://apps.apple.com/us/app/id1528742741) | Live rider positions and rankings, stage profiles and maps, commentary, video, fantasy                                                                                                                         | Free                                                                                                 | Single organiser, rich content        |
| [Tour Tracker](https://apps.apple.com/us/app/id638270049)        | Animated maps, live climb and sprint results, standings for every jersey, "Time Machine" replay                                                                                                                | Free, with paid tiers from $3.99 to $11.99                                                           | Best example of following a race live |

**What to learn from them**

- **Show change, not just position.** ProCyclingStats shows movement next to each rider's virtual standing. This meets the fans' need to understand how the latest stage changed a classification.
- **Keep it focused.** A 2024 review of the Tour de France app complains of confusing navigation and "too much content". The app is rated 3.9 (335 ratings) and Tour Tracker 4.9 (6.9K ratings) in the US App Store. This is a weak signal, as only a few reviews were visible.
- **Replay is useful.** Tour Tracker can pause and rewind its live coverage. Our race simulation can give a similar experience with seed data.

## Timing and scoring tools

| Product                                                                             | What it offers                                                                                                                                                                                                                                   | Price                      | Relevance to us                                            |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- | ---------------------------------------------------------- |
| [CrossMgr suite](https://github.com/esitarski/CrossMgr)                             | Race timing, the RaceDB check-in database, and [StageRaceGC](https://sites.google.com/site/crossmgrsoftware/project-updates/stageracegcindividualgcandteamgccalculator), which calculates individual and team classifications from an Excel file | Free                       | Closest to our classification engine                       |
| [RACE RESULT](https://web.raceresult.com/en/solutions/cycling)                      | Timing, scoring, registration and online results for many sports; stage races need to be [configured](https://www.raceresult.com/en/support/kb?id=22467)                                                                                         | €0.09–0.32 per participant | Strongest general-purpose option                           |
| [MYLAPS Orbits Cycling](https://www.mylaps.com/introducing-the-new-orbits-cycling/) | Timing and scoring for cycling club races, with transponders and finish photos                                                                                                                                                                   | Not found                  | Built around timing hardware; stage race support not found |

**What to learn from them**

- **Recalculate everything from recorded results.** StageRaceGC rescores the whole race on every run, so a correction to an early stage reaches every standing. This supports our rule that classifications are derived and never edited.
- **Group riders automatically.** RACE RESULT's [BunchTime](https://www.raceresult.com/en/support/kbexport2?id=2961) function starts a new group when the gap between riders exceeds a set number of seconds.
- **Block duplicate numbers.** RaceDB does not issue the same bib number to two riders. Our organisers need the same check.
- **Setup is a weak point.** StageRaceGC needs a spreadsheet with specific sheet names, and RACE RESULT needs a stage race configured by hand. Our setup flow should need neither.

## Comparison

| Capability                                  | Fan products | CrossMgr suite | RACE RESULT                 | Our MVP       |
| ------------------------------------------- | ------------ | -------------- | --------------------------- | ------------- |
| Stage races                                 | Yes          | Yes            | Yes, configured by hand     | Yes, built in |
| Points and mountains classifications        | Yes          | Yes            | Points; mountains not found | Yes           |
| Same-time groups                            | Display only | Not found      | Yes                         | Yes           |
| Organiser setup flow                        | No           | Yes            | Yes                         | Yes           |
| Pages designed for fans                     | Yes          | Not found      | Online result lists         | Yes           |
| Provisional, official and corrected results | Not found    | Not found      | Not found                   | Yes           |
| Live GPS tracking                           | Some         | Not found      | Not found                   | No            |
| Timing hardware                             | No           | Yes            | Yes                         | No            |
| Large historical database                   | Some         | No             | No                          | No            |

## Where we stand out

1. **One flow from setup to fan page.** No reviewed product clearly covers organisers, commissaires and fans together.
2. **Visible result status.** Provisional, official and corrected results are clearly marked. This matters in practice: after a [Tour of Britain stage](https://www.stickybottle.com/races-results/tour-britain-stage-result-revised-now-leaders-jersey-changes-hands-video/), a revised result changed who held the leader's jersey.
3. **Stage race rules built in.** Classifications, time gaps and penalties work without spreadsheets or configuration.

The first two rest on what public sources show, so they should be described as our focus, not as proof that nobody else does this.

## Recommendations for the MVP

| Priority | Recommendation                                                                       | Reason                                                                                                         |
| -------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Must     | Recalculate all classifications from recorded results after every change             | Proven approach; corrections stay consistent                                                                   |
| Must     | Show result status on every results and classification page                          | Our clearest difference                                                                                        |
| Must     | Show each rider's movement since the previous stage                                  | Helps fans see what changed                                                                                    |
| Should   | Suggest same-time groups from the recorded gaps, and let the commissaire change them | Fast entry, but [the commissaires decide](https://inrng.com/2018/06/three-second-rule/) which gap rule applies |
| Should   | Provide a simulated race in progress                                                 | Shows the live experience without real tracking                                                                |
| Won't    | GPS tracking, timing hardware, historical database, fantasy games                    | Established products lead, and the primary flow does not need them                                             |

## Limits of this research

- ProCyclingStats blocked direct reading of its pages, so its entry relies on search results.
- The CrossMgr pages and the MYLAPS manual could not be read in full. Their entries rely on search summaries, and the MYLAPS manual dates from 2017.
- Tools used privately by professional race organisers and official timing companies are not covered, because little about them is public.
- The gap rule for same-time groups was confirmed only through secondary sources. Check the current UCI regulations before implementing it.
