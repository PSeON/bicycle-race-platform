"""Steps that all setup changes share: locking, race versions and the change log."""

from collections.abc import Mapping
from datetime import datetime

from pydantic_core import to_jsonable_python
from sqlalchemy import ColumnElement, func, or_, select, update
from sqlalchemy.orm import Session

from app.data.models import Race
from app.data.races import find_race
from app.domain.race import Progress
from app.domain.setup import find_publishing_problems
from app.services.accounts import SignedInUser
from app.services.change_log import add_log_entry
from app.services.errors import NotFound, WrongStatus
from app.services.races import check_access

# Any fixed number. It only has to differ from other advisory locks, and there are none.
_SETUP_LOCK = 1


def lock_setup(session: Session) -> None:
    """Let only one setup change run at a time, until the end of the transaction.

    Names and series concern several races, so locking a single race is not enough. Results do not
    wait for this lock.
    """
    session.execute(select(func.pg_advisory_xact_lock(_SETUP_LOCK)))


def get_race_for_setup(
    session: Session,
    slug: str,
    *,
    by: SignedInUser,
    other_series_id: int | None = None,
) -> Race:
    """Lock a race the user works with, and every race whose version may have to rise with it."""
    lock_setup(session)
    own_series = select(Race.series_id).where(Race.slug == slug).scalar_subquery()
    lock_races(
        session,
        or_(
            Race.slug == slug,
            Race.series_id == own_series,
            Race.series_id == other_series_id,
        ),
    )
    race = reload_race(session, slug)
    check_access(session, race, by)
    return race


def lock_races(session: Session, condition: ColumnElement[bool]) -> list[int]:
    """Lock races in order of their id, so that two changes cannot block each other."""
    return list(
        session.scalars(
            select(Race.id).where(condition).order_by(Race.id).with_for_update()
        )
    )


def reload_race(session: Session, slug: str) -> Race:
    """Return the race as the database has it now."""
    session.flush()
    race = find_race(session, slug)
    if race is None:
        message = "This race does not exist."
        raise NotFound(message)
    return race


def check_not_started(race: Race, what: str) -> None:
    if race.progress is not Progress.UPCOMING:
        message = f"{what} can be changed only before the first stage starts."
        raise WrongStatus(message)


def get_publishing_problems(race: Race) -> list[str]:
    return find_publishing_problems(
        race.format,
        stage_count=len(race.stages),
        teams=[(entry.team.name, len(entry.riders)) for entry in race.team_entries],
    )


def record_change(
    session: Session,
    race: Race,
    *,
    by: SignedInUser,
    now: datetime,
    action: str,
    old: Mapping[str, object] | None = None,
    new: Mapping[str, object] | None = None,
    series_ids: tuple[int | None, ...] = (),
) -> None:
    """Raise the version of a race and of those in the given series, and log the change."""
    race.version += 1
    raise_series_versions(session, series_ids, except_race_id=race.id)
    add_log_entry(
        session,
        race_id=race.id,
        by=by,
        now=now,
        action=action,
        old_value=to_jsonable_python(old),
        new_value=to_jsonable_python(new),
    )


def raise_series_versions(
    session: Session, series_ids: tuple[int | None, ...], *, except_race_id: int
) -> None:
    """Pages of these races link to the changed race, so they have to reload too."""
    ids = {series_id for series_id in series_ids if series_id is not None}
    if ids:
        session.execute(
            update(Race)
            .where(Race.series_id.in_(ids), Race.id != except_race_id)
            .values(version=Race.version + 1)
            .execution_options(synchronize_session=False)
        )


def get_differences(
    old: Mapping[str, object], new: Mapping[str, object]
) -> tuple[dict[str, object], dict[str, object]]:
    """Return only the values that differ, before and after."""
    changed = [name for name in new if old.get(name) != new[name]]
    return {name: old.get(name) for name in changed}, {
        name: new[name] for name in changed
    }


def record_shared_change(
    session: Session,
    race_ids: list[int],
    *,
    by: SignedInUser,
    now: datetime,
    action: str,
    old: Mapping[str, object] | None = None,
    new: Mapping[str, object] | None = None,
) -> None:
    """Log a change once in each race it affects, and raise the versions of these races.

    A change that affects no race, such as a new team, is logged without one.
    """
    if race_ids:
        session.execute(
            update(Race).where(Race.id.in_(race_ids)).values(version=Race.version + 1)
        )
    for race_id in race_ids or [None]:
        add_log_entry(
            session,
            race_id=race_id,
            by=by,
            now=now,
            action=action,
            old_value=to_jsonable_python(old),
            new_value=to_jsonable_python(new),
        )
