"""Queries for public pages. They load only what one page shows, and never find drafts."""

from collections.abc import Iterable, Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.data.models import (
    Penalty,
    Race,
    RaceSeries,
    ResultSet,
    Stage,
    StageOutcome,
    Standings,
    StartListEntry,
    TeamEntry,
)
from app.domain.race import Outcome, Progress


def find_published_races(session: Session) -> list[Race]:
    query = (
        select(Race)
        .where(Race.is_published)
        .options(selectinload(Race.stages).selectinload(Stage.results))
        .order_by(Race.start_date, Race.id)
    )
    return list(session.scalars(query))


def find_published_race(session: Session, slug: str) -> Race | None:
    """Return a race with its stages and start list, but without its results."""
    stages = selectinload(Race.stages)
    entries = selectinload(Race.team_entries)
    query = (
        select(Race)
        .where(Race.slug == slug, Race.is_published)
        .options(
            selectinload(Race.series).selectinload(
                RaceSeries.races.and_(Race.is_published)
            ),
            stages.selectinload(Stage.locations),
            stages.selectinload(Stage.results),
            entries.selectinload(TeamEntry.team),
            entries.selectinload(TeamEntry.riders).selectinload(StartListEntry.rider),
        )
    )
    return session.scalar(query)


def find_published_version(session: Session, slug: str) -> int | None:
    return session.scalar(
        select(Race.version).where(Race.slug == slug, Race.is_published)
    )


def get_entry(session: Session, race_id: int, start_number: int) -> StartListEntry:
    return session.scalars(
        select(StartListEntry)
        .where(
            StartListEntry.race_id == race_id,
            StartListEntry.start_number == start_number,
        )
        .options(joinedload(StartListEntry.rider))
    ).one()


def get_full_results(session: Session, stage_id: int) -> ResultSet | None:
    """Return everything recorded for one stage."""
    return session.scalar(
        select(ResultSet)
        .where(ResultSet.stage_id == stage_id)
        .options(
            selectinload(ResultSet.outcomes),
            selectinload(ResultSet.passages),
            selectinload(ResultSet.penalties),
        )
        .execution_options(populate_existing=True)
    )


def get_first_finishers(
    session: Session, result_set_id: int, count: int
) -> list[StageOutcome]:
    return list(
        session.scalars(
            select(StageOutcome)
            .where(
                StageOutcome.result_set_id == result_set_id,
                StageOutcome.position <= count,
            )
            .order_by(StageOutcome.position)
        )
    )


def get_standings(session: Session, stage_id: int) -> list[Standings]:
    return list(
        session.scalars(select(Standings).where(Standings.stage_id == stage_id))
    )


def get_stages_with_standings(session: Session, race_id: int) -> list[int]:
    """Return the numbers of stages that have standings, in order."""
    return list(
        session.scalars(
            select(Stage.number)
            .join(Standings, Standings.stage_id == Stage.id)
            .where(Stage.race_id == race_id)
            .distinct()
            .order_by(Stage.number)
        )
    )


def get_rider_outcomes(
    session: Session, entry_id: int
) -> dict[int, tuple[StageOutcome, StageOutcome | None]]:
    """Return the outcomes of a rider by stage id, each with that of the stage winner."""
    own = {
        stage_id: outcome
        for stage_id, outcome in session.execute(
            select(ResultSet.stage_id, StageOutcome)
            .join(StageOutcome, StageOutcome.result_set_id == ResultSet.id)
            .where(StageOutcome.start_list_entry_id == entry_id)
        )
    }
    winners = {
        outcome.result_set_id: outcome
        for outcome in session.scalars(
            select(StageOutcome).where(
                StageOutcome.result_set_id.in_(
                    [outcome.result_set_id for outcome in own.values()]
                ),
                StageOutcome.position == 1,
            )
        )
    }
    return {
        stage_id: (outcome, winners.get(outcome.result_set_id))
        for stage_id, outcome in own.items()
    }


def get_rider_penalties(session: Session, entry_id: int) -> list[tuple[int, Penalty]]:
    """Return the penalties of a rider, each with its stage number."""
    rows = session.execute(
        select(Stage.number, Penalty)
        .join(ResultSet, ResultSet.stage_id == Stage.id)
        .join(Penalty, Penalty.result_set_id == ResultSet.id)
        .where(Penalty.start_list_entry_id == entry_id)
        .order_by(Stage.number, Penalty.id)
    )
    return [(stage_number, penalty) for stage_number, penalty in rows]


def get_departures(
    session: Session, entries: Iterable[StartListEntry]
) -> dict[int, tuple[int, Outcome]]:
    """Return who left the race, by entry id, with the stage number and the reason."""
    rows: Sequence[tuple[int, int, Outcome]] = session.execute(
        select(StageOutcome.start_list_entry_id, Stage.number, StageOutcome.outcome)
        .join(ResultSet, ResultSet.id == StageOutcome.result_set_id)
        .join(Stage, Stage.id == ResultSet.stage_id)
        .where(
            StageOutcome.start_list_entry_id.in_([entry.id for entry in entries]),
            StageOutcome.outcome != Outcome.FINISHED,
            Stage.progress != Progress.CANCELLED,
        )
        .order_by(Stage.number)
    ).all()
    departures: dict[int, tuple[int, Outcome]] = {}
    for entry_id, stage_number, outcome in rows:
        departures.setdefault(entry_id, (stage_number, outcome))
    return departures
