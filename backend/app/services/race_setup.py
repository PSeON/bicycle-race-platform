"""Creates, changes and publishes races."""

from collections.abc import Mapping
from dataclasses import asdict, replace
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data.models import Race, RaceSeries
from app.data.races import to_race_data
from app.domain.setup import FieldProblem, RaceDetails, find_race_problems
from app.services.accounts import SignedInUser
from app.services.errors import InvalidInput, WrongStatus
from app.services.setup_changes import (
    check_not_started,
    get_differences,
    get_publishing_problems,
    get_race_for_setup,
    lock_setup,
    record_change,
    reload_race,
)
from app.services.slugs import create_slug
from app.services.standings import replace_standings


def create_race(
    session: Session, *, details: RaceDetails, by: SignedInUser, now: datetime
) -> Race:
    """Create a draft, which belongs to whoever creates it."""
    lock_setup(session)
    _check_details(session, details, race=None)
    race = Race(slug=create_slug(details.name), owner_id=by.id, **asdict(details))
    session.add(race)
    session.flush()
    record_change(
        session,
        race,
        by=by,
        now=now,
        action="created the race",
        new=asdict(details),
        series_ids=(race.series_id,),
    )
    return reload_race(session, race.slug)


def update_race(
    session: Session,
    *,
    slug: str,
    changes: Mapping[str, Any],
    by: SignedInUser,
    now: datetime,
) -> Race:
    """Change some details of a race. The address follows the name until it is published."""
    race = get_race_for_setup(
        session, slug, by=by, other_series_id=changes.get("series_id")
    )
    old = _get_details(race)
    new = replace(old, **changes)
    if new == old:
        return race
    if new.format is not old.format:
        check_not_started(race, "The format")
    _check_details(session, new, race=race)

    for name, value in asdict(new).items():
        setattr(race, name, value)
    if not race.is_published:
        race.slug = create_slug(new.name)
    old_values, new_values = get_differences(asdict(old), asdict(new))
    record_change(
        session,
        race,
        by=by,
        now=now,
        action="changed the race details",
        old=old_values,
        new=new_values,
        series_ids=(old.series_id, new.series_id),
    )
    race = reload_race(session, race.slug)
    if new.youth_born_on_or_after != old.youth_born_on_or_after:
        replace_standings(session, race, to_race_data(race))
    return race


def publish_race(
    session: Session, *, slug: str, by: SignedInUser, now: datetime
) -> Race:
    """Make a race visible to everyone."""
    race = get_race_for_setup(session, slug, by=by)
    if race.is_published:
        return race
    problems = get_publishing_problems(race)
    if problems:
        raise WrongStatus(" ".join(problems))
    race.is_published = True
    record_change(
        session,
        race,
        by=by,
        now=now,
        action="published the race",
        series_ids=(race.series_id,),
    )
    return reload_race(session, slug)


def _get_details(race: Race) -> RaceDetails:
    return RaceDetails(
        name=race.name,
        format=race.format,
        start_date=race.start_date,
        end_date=race.end_date,
        series_id=race.series_id,
        youth_born_on_or_after=race.youth_born_on_or_after,
    )


def _check_details(
    session: Session, details: RaceDetails, *, race: Race | None
) -> None:
    stage_dates = [stage.date for stage in race.stages] if race else []
    problems: list[FieldProblem] = find_race_problems(details, stage_dates)

    same_address = select(Race.id).where(Race.slug == create_slug(details.name))
    if race:
        same_address = same_address.where(Race.id != race.id)
    is_renamed = race is None or race.name != details.name
    if is_renamed and session.scalar(same_address) is not None:
        message = "Another race has this name. Add the year, for example."
        problems.append((("name",), message))
    if details.series_id is not None and not session.get(RaceSeries, details.series_id):
        problems.append((("series_id",), "This series does not exist."))
    if problems:
        raise InvalidInput(problems)
