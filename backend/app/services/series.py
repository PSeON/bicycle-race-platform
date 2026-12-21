"""Creates, changes and deletes race series."""

from collections.abc import Mapping
from dataclasses import asdict, dataclass, replace
from datetime import datetime
from typing import Any

from sqlalchemy import and_, delete, func, select
from sqlalchemy.orm import Session

from app.data.models import Race, RaceSeries
from app.services.accounts import SignedInUser
from app.services.errors import InvalidInput, NotFound
from app.services.races import check_not_shared, is_known_to, is_run_by_others
from app.services.setup_changes import (
    get_differences,
    lock_races,
    lock_setup,
    record_shared_change,
)


@dataclass(frozen=True, slots=True, kw_only=True)
class SeriesDetails:
    name: str
    description: str | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class SeriesSummary:
    series: RaceSeries
    # Without the drafts of other organisers.
    race_count: int
    can_change: bool


def get_all_series(session: Session, *, user: SignedInUser) -> list[SeriesSummary]:
    query = (
        select(RaceSeries, func.count(Race.id))
        .outerjoin(Race, and_(Race.series_id == RaceSeries.id, is_known_to(user)))
        .group_by(RaceSeries.id)
        .order_by(RaceSeries.name)
    )
    locked = set(session.scalars(select(Race.series_id).where(is_run_by_others(user))))
    return [
        SeriesSummary(
            series=series, race_count=race_count, can_change=series.id not in locked
        )
        for series, race_count in session.execute(query)
    ]


def create_series(
    session: Session, *, details: SeriesDetails, by: SignedInUser, now: datetime
) -> RaceSeries:
    lock_setup(session)
    _check_name(session, details.name)
    series = RaceSeries(**asdict(details))
    session.add(series)
    session.flush()
    action = f"created the series {series.name}"
    record_shared_change(
        session, [], by=by, now=now, action=action, new=asdict(details)
    )
    return series


def update_series(
    session: Session,
    *,
    series_id: int,
    changes: Mapping[str, Any],
    by: SignedInUser,
    now: datetime,
) -> RaceSeries:
    """Change a series. Its races keep their own names."""
    series = _get_series(session, series_id)
    current = SeriesDetails(name=series.name, description=series.description)
    details = replace(current, **changes)
    _check_name(session, details.name, series_id=series_id)
    old, new = get_differences(asdict(current), asdict(details))
    if new:
        race_ids = lock_races(session, Race.series_id == series_id)
        check_not_shared(session, race_ids, by=by, what="series")
        action = f"changed the series {series.name}"
        record_shared_change(
            session, race_ids, by=by, now=now, action=action, old=old, new=new
        )
        series.name = details.name
        series.description = details.description
    return series


def delete_series(
    session: Session, *, series_id: int, by: SignedInUser, now: datetime
) -> None:
    """Delete a series, and keep its races."""
    series = _get_series(session, series_id)
    race_ids = lock_races(session, Race.series_id == series_id)
    check_not_shared(session, race_ids, by=by, what="series")
    old = {"name": series.name, "description": series.description}
    record_shared_change(
        session,
        race_ids,
        by=by,
        now=now,
        action=f"deleted the series {series.name}",
        old=old,
    )
    session.execute(delete(RaceSeries).where(RaceSeries.id == series_id))


def _get_series(session: Session, series_id: int) -> RaceSeries:
    lock_setup(session)
    series = session.get(RaceSeries, series_id)
    if series is None:
        message = "This series does not exist."
        raise NotFound(message)
    return series


def _check_name(session: Session, name: str, *, series_id: int | None = None) -> None:
    query = select(RaceSeries.id).where(RaceSeries.name == name)
    if series_id is not None:
        query = query.where(RaceSeries.id != series_id)
    if session.scalar(query) is not None:
        raise InvalidInput([(("name",), "Another series has this name.")])
