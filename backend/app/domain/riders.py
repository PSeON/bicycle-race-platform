"""Who is still in the race before a stage."""

from app.domain.race import Outcome, Progress, RaceData


def find_departures(race: RaceData, stage_number: int) -> dict[int, int]:
    """Return who left the race before a stage, with the number of the stage they left on.

    A cancelled stage counts for nothing, so nobody leaves the race on it.
    """
    departures: dict[int, int] = {}
    for stage in sorted(race.stages, key=lambda stage: stage.number):
        if stage.number >= stage_number:
            break
        if stage.progress is Progress.CANCELLED or stage.results is None:
            continue
        for outcome in stage.results.outcomes:
            if outcome.outcome is not Outcome.FINISHED:
                departures.setdefault(outcome.start_number, stage.number)
    return departures


def find_riders_in_race(race: RaceData, stage_number: int) -> set[int]:
    """Return the start numbers of everyone who may start a stage."""
    departures = find_departures(race, stage_number)
    return {entry.start_number for entry in race.start_list} - departures.keys()
