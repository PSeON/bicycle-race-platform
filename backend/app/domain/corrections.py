"""What a change of results means for their status and for later stages."""

from dataclasses import replace

from app.domain.race import (
    Outcome,
    Progress,
    RaceData,
    ResultSet,
    ResultStatus,
    StageOutcome,
)
from app.domain.riders import find_riders_in_race


def replace_results(race: RaceData, stage_number: int, results: ResultSet) -> RaceData:
    """Return the race with new results for one stage. Changing official results corrects them."""
    if results.status is ResultStatus.OFFICIAL:
        results = replace(results, status=ResultStatus.CORRECTED)
    return replace(
        race,
        stages=tuple(
            replace(stage, results=results) if stage.number == stage_number else stage
            for stage in race.stages
        ),
    )


def complete_later_finishes(race: RaceData, stage_number: int) -> RaceData:
    """Give riders who returned to the race an outcome on the next recorded stage.

    When an abandon is withdrawn, later finishes no longer cover everyone in the race. The rider
    gets "did not start" there, until a commissaire corrects it.
    """
    for stage in sorted(race.stages, key=lambda stage: stage.number):
        results = stage.results
        if (
            stage.number <= stage_number
            or stage.progress is Progress.CANCELLED
            or results is None
            or not results.is_finish_recorded
        ):
            continue
        missing = find_riders_in_race(race, stage.number) - {
            outcome.start_number for outcome in results.outcomes
        }
        if missing:
            non_starters = tuple(
                StageOutcome(start_number=number, outcome=Outcome.DID_NOT_START)
                for number in missing
            )
            outcomes = sort_outcomes(results.outcomes + non_starters)
            race = replace_results(
                race, stage.number, replace(results, outcomes=outcomes)
            )
    return race


def sort_outcomes(outcomes: tuple[StageOutcome, ...]) -> tuple[StageOutcome, ...]:
    """Return outcomes in a fixed order, so that equal results compare as equal."""
    return tuple(sorted(outcomes, key=lambda outcome: outcome.start_number))
