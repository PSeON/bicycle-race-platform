"""Adds, changes and removes the stages of a race."""

from dataclasses import asdict
from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.data.models import Passage, Race, ScoringLocation, Stage
from app.data.races import to_race_data
from app.domain.race import LocationKind, Progress, RaceFormat
from app.domain.setup import (
    FieldProblem,
    LocationDetails,
    StageDetails,
    find_stage_problems,
)
from app.services.accounts import SignedInUser
from app.services.errors import InvalidInput, NotFound, WrongStatus
from app.services.races import is_visible_to
from app.services.setup_changes import (
    check_not_started,
    get_differences,
    get_publishing_problems,
    get_race_for_setup,
    record_change,
    reload_race,
)
from app.services.standings import replace_standings

MAX_STAGES = 50
# Above every real number, so stages can change places without two having the same number.
_TEMPORARY_NUMBER = 1000


def create_stage(
    session: Session,
    *,
    slug: str,
    details: StageDetails,
    by: SignedInUser,
    now: datetime,
) -> Race:
    """Add a stage. Its number follows from its start time."""
    race = get_race_for_setup(session, slug, by=by)
    check_not_started(race, "The list of stages")
    if race.format is RaceFormat.CLASSIC and race.stages:
        message = "A classic has only one stage."
        raise WrongStatus(message)
    if len(race.stages) >= MAX_STAGES:
        message = f"A race can have at most {MAX_STAGES} stages."
        raise WrongStatus(message)
    _check_details(session, race, details, stage=None)

    stage = Stage(number=_TEMPORARY_NUMBER, locations=[])
    _apply_details(stage, details)
    race.stages.append(stage)
    _number_stages(session, race)
    record_change(
        session,
        race,
        by=by,
        now=now,
        action=f"added stage {stage.number}",
        new=asdict(details),
    )
    return reload_race(session, slug)


def update_stage(
    session: Session,
    *,
    stage_id: int,
    details: StageDetails,
    by: SignedInUser,
    now: datetime,
) -> Race:
    """Replace the details of a stage, with its sprints and climbs."""
    race, stage = _get_stage_for_setup(session, stage_id, by=by)
    old = _get_details(stage)
    _check_details(session, race, details, stage=stage)

    _apply_details(stage, details)
    _number_stages(session, race)
    race = reload_race(session, race.slug)
    stage = _find_stage(race, stage_id)
    old_values, new_values = get_differences(asdict(old), asdict(_get_details(stage)))
    if new_values:
        record_change(
            session,
            race,
            by=by,
            now=now,
            action=f"changed stage {stage.number}",
            old=old_values,
            new=new_values,
        )
        # Other points or bonuses change the standings.
        replace_standings(session, race, to_race_data(race))
        session.flush()
    return race


def delete_stage(
    session: Session, *, stage_id: int, by: SignedInUser, now: datetime
) -> Race:
    """Remove a stage before the race starts. Later ones get lower numbers."""
    race, stage = _get_stage_for_setup(session, stage_id, by=by)
    check_not_started(race, "The list of stages")
    details, number = _get_details(stage), stage.number
    session.execute(delete(Stage).where(Stage.id == stage_id))

    race = reload_race(session, race.slug)
    if race.is_published and get_publishing_problems(race):
        message = "A published race needs at least one stage."
        raise WrongStatus(message)
    _number_stages(session, race)
    record_change(
        session,
        race,
        by=by,
        now=now,
        action=f"removed stage {number}",
        old=asdict(details),
    )
    return reload_race(session, race.slug)


def _get_stage_for_setup(
    session: Session, stage_id: int, *, by: SignedInUser
) -> tuple[Race, Stage]:
    slug = session.scalar(
        select(Race.slug)
        .join(Race.stages)
        .where(Stage.id == stage_id, is_visible_to(by))
    )
    if slug is None:
        raise _missing_stage()
    race = get_race_for_setup(session, slug, by=by)
    return race, _find_stage(race, stage_id)


def _find_stage(race: Race, stage_id: int) -> Stage:
    for stage in race.stages:
        if stage.id == stage_id:
            return stage
    raise _missing_stage()


def _missing_stage() -> NotFound:
    return NotFound("This stage does not exist.")


def _check_details(
    session: Session, race: Race, details: StageDetails, *, stage: Stage | None
) -> None:
    problems = find_stage_problems(
        details, race_start=race.start_date, race_end=race.end_date
    )
    others = [other for other in race.stages if other is not stage]
    if any(other.start_time == details.start_time for other in others):
        problems.append((("start_time",), "Another stage starts at this time."))
    if stage is not None:
        problems += _find_changes_too_late(session, race, stage, details)
    known = {location.id for location in stage.locations} if stage else set()
    for index, location in enumerate(details.locations):
        if location.id is not None and location.id not in known:
            message = "This sprint or climb no longer exists."
            problems.append((("locations", index), message))
    ids = [location.id for location in details.locations if location.id is not None]
    if len(ids) != len(set(ids)):
        problems.append((("locations",), "A sprint or climb is listed twice."))
    if problems:
        raise InvalidInput(problems)


def _find_changes_too_late(
    session: Session, race: Race, stage: Stage, details: StageDetails
) -> list[FieldProblem]:
    """Find changes that would contradict what has already happened in the race."""
    problems: list[FieldProblem] = []
    if race.progress is not Progress.UPCOMING:
        earlier = sum(
            other.start_time < details.start_time
            for other in race.stages
            if other is not stage
        )
        if earlier != stage.number - 1:
            message = "The order of stages cannot change after the race has started."
            problems.append((("start_time",), message))
    if stage.progress is not Progress.UPCOMING and details.type is not stage.type:
        message = "The type cannot change after the stage has started."
        problems.append((("type",), message))

    kept = {
        location.id: (index, location.kind)
        for index, location in enumerate(details.locations)
    }
    recorded_ids = set(
        session.scalars(
            select(Passage.location_id).where(
                Passage.location_id.in_([location.id for location in stage.locations])
            )
        )
    )
    for location in stage.locations:
        if location.id not in recorded_ids:
            continue
        index, kind = kept.get(location.id, (None, None))
        if kind is None:
            message = f"{location.name} has recorded results, so it cannot be removed."
            problems.append((("locations",), message))
        elif index is not None and kind is not location.kind:
            message = "The kind cannot change, because results are recorded here."
            problems.append((("locations", index, "kind"), message))
    return problems


def _get_details(stage: Stage) -> StageDetails:
    finish = _get_finish(stage)
    return StageDetails(
        date=stage.date,
        start_time=stage.start_time,
        start_city=stage.start_city,
        start_country=stage.start_country,
        finish_city=stage.finish_city,
        finish_country=stage.finish_country,
        distance_km=stage.distance_km,
        type=stage.type,
        finish_points=tuple(finish.points),
        finish_bonuses=tuple(finish.bonuses),
        locations=tuple(
            LocationDetails(
                id=location.id,
                kind=location.kind,
                name=location.name,
                km=location.km,
                climb_category=location.climb_category,
                points=tuple(location.points),
                bonuses=tuple(location.bonuses),
            )
            for location in stage.locations
            if location is not finish
        ),
    )


def _get_finish(stage: Stage) -> ScoringLocation:
    return next(
        location for location in stage.locations if location.kind is LocationKind.FINISH
    )


def _apply_details(stage: Stage, details: StageDetails) -> None:
    stage.date = details.date
    stage.start_time = details.start_time
    stage.start_city = details.start_city
    stage.start_country = details.start_country
    stage.finish_city = details.finish_city
    stage.finish_country = details.finish_country
    stage.distance_km = details.distance_km
    stage.type = details.type

    existing = {location.id: location for location in stage.locations}
    finish = (
        _get_finish(stage)
        if stage.locations
        else ScoringLocation(kind=LocationKind.FINISH)
    )
    # The finish is where the stage ends, so its name and distance are never entered twice.
    finish.name = details.finish_city
    finish.km = details.distance_km
    finish.points = list(details.finish_points)
    finish.bonuses = list(details.finish_bonuses)

    locations: list[ScoringLocation] = []
    for new in details.locations:
        location = ScoringLocation() if new.id is None else existing[new.id]
        location.kind = new.kind
        location.name = new.name
        location.km = new.km
        location.climb_category = new.climb_category
        location.points = list(new.points)
        location.bonuses = list(new.bonuses)
        locations.append(location)
    stage.locations = [*locations, finish]


def _number_stages(session: Session, race: Race) -> None:
    """Number the stages by start time. The database never allows a number twice."""
    in_order = sorted(race.stages, key=lambda stage: stage.start_time)
    if [stage.number for stage in in_order] == list(range(1, len(in_order) + 1)):
        return
    for first in (_TEMPORARY_NUMBER, 1):
        for number, stage in enumerate(in_order, start=first):
            stage.number = number
        session.flush()
