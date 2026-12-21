"""Loads a whole race, and turns it into the plain data that the domain works on."""

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.data import models
from app.domain.race import (
    Passage,
    Penalty,
    RaceData,
    ResultSet,
    ScoringLocation,
    Stage,
    StageOutcome,
    StartListEntry,
)


def find_race(session: Session, slug: str, *, lock: bool = False) -> models.Race | None:
    """Return a race with its stages, start list and results.

    A locked race can be changed by only one transaction at a time. Others wait for it.
    """
    stages = selectinload(models.Race.stages)
    results = stages.selectinload(models.Stage.results)
    team_entries = selectinload(models.Race.team_entries)
    entries = team_entries.selectinload(models.TeamEntry.riders)
    query = (
        select(models.Race)
        .where(models.Race.slug == slug)
        .options(
            selectinload(models.Race.series),
            selectinload(models.Race.owner),
            selectinload(models.Race.commissaires),
            stages.selectinload(models.Stage.locations),
            results.selectinload(models.ResultSet.outcomes),
            results.selectinload(models.ResultSet.passages),
            results.selectinload(models.ResultSet.penalties),
            team_entries.selectinload(models.TeamEntry.team),
            entries.selectinload(models.StartListEntry.rider),
        )
        .execution_options(populate_existing=True)
    )
    if lock:
        query = query.with_for_update(of=models.Race)
    return session.scalar(query)


def get_start_list(race: models.Race) -> list[models.StartListEntry]:
    return sorted(
        (entry for team_entry in race.team_entries for entry in team_entry.riders),
        key=lambda entry: entry.start_number,
    )


def to_race_data(race: models.Race) -> RaceData:
    start_list = get_start_list(race)
    numbers = {entry.id: entry.start_number for entry in start_list}
    return RaceData(
        format=race.format,
        start_list=tuple(
            StartListEntry(
                start_number=entry.start_number, date_of_birth=entry.rider.date_of_birth
            )
            for entry in start_list
        ),
        stages=tuple(
            Stage(
                number=stage.number,
                type=stage.type,
                progress=stage.progress,
                locations=tuple(
                    ScoringLocation(
                        id=location.id,
                        kind=location.kind,
                        climb_category=location.climb_category,
                        points=tuple(location.points),
                        bonuses=tuple(location.bonuses),
                    )
                    for location in stage.locations
                ),
                results=_to_result_set(stage.results, numbers)
                if stage.results
                else None,
            )
            for stage in race.stages
        ),
        youth_born_on_or_after=race.youth_born_on_or_after,
    )


def _to_result_set(results: models.ResultSet, numbers: dict[int, int]) -> ResultSet:
    return ResultSet(
        status=results.status,
        is_finish_recorded=results.is_finish_recorded,
        outcomes=tuple(
            sorted(
                (
                    StageOutcome(
                        start_number=numbers[outcome.start_list_entry_id],
                        outcome=outcome.outcome,
                        position=outcome.position,
                        recorded_time=outcome.recorded_time,
                        awarded_time=outcome.awarded_time,
                        hundredths=outcome.hundredths,
                    )
                    for outcome in results.outcomes
                ),
                key=lambda outcome: outcome.start_number,
            )
        ),
        passages=tuple(
            sorted(
                (
                    Passage(
                        location_id=passage.location_id,
                        start_number=numbers[passage.start_list_entry_id],
                        place=passage.place,
                    )
                    for passage in results.passages
                ),
                key=lambda passage: (passage.location_id, passage.place),
            )
        ),
        penalties=tuple(
            Penalty(
                start_number=numbers[penalty.start_list_entry_id],
                type=penalty.type,
                amount=penalty.amount,
                reason=penalty.reason,
            )
            for penalty in results.penalties
        ),
    )
