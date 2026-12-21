"""Finds races for signed-in users, and decides who may work with which race."""

from typing import assert_never

from sqlalchemy import ColumnElement, and_, exists, false, or_, select, true
from sqlalchemy.orm import Session, selectinload

from app.data.models import Race, Role, Stage, race_commissaire
from app.data.races import find_race
from app.services.accounts import SignedInUser
from app.services.errors import Forbidden, NotFound


def is_visible_to(user: SignedInUser) -> ColumnElement[bool]:
    """Match the races a user works with. Any other race looks as if it did not exist (SEC-14).

    Every check of access to a race uses this one rule.
    """
    match user.role:
        case Role.ADMIN:
            return true()
        case Role.ORGANISER:
            return Race.owner_id == user.id
        case Role.COMMISSAIRE:
            assigned = select(race_commissaire.c.race_id).where(
                race_commissaire.c.user_id == user.id
            )
            return and_(Race.is_published, Race.id.in_(assigned))
        case _:
            assert_never(user.role)


def is_known_to(user: SignedInUser) -> ColumnElement[bool]:
    """Match the races whose existence is no secret to a user: their own and published ones."""
    return or_(Race.is_published, is_visible_to(user))


def is_run_by_others(user: SignedInUser) -> ColumnElement[bool]:
    """Match the races that keep a user from changing the teams, riders and series in them."""
    if user.role is Role.ADMIN:
        return false()
    return Race.owner_id.is_distinct_from(user.id)


def check_not_shared(
    session: Session, race_ids: list[int], *, by: SignedInUser, what: str
) -> None:
    """Refuse to change a team, rider or series that is also in a race of someone else."""
    others = exists().where(Race.id.in_(race_ids), is_run_by_others(by))
    if session.scalar(select(others)):
        message = (
            f"This {what} is also in a race of another organiser,"
            " so only the administrator can change or delete it."
        )
        raise Forbidden(message)


def get_races(session: Session, *, user: SignedInUser) -> list[Race]:
    """Return all races the user may see, latest first."""
    query = (
        select(Race)
        .where(is_visible_to(user))
        .order_by(Race.start_date.desc(), Race.id)
        .options(selectinload(Race.owner))
    )
    return list(session.scalars(query))


def get_race(
    session: Session, slug: str, *, user: SignedInUser, lock: bool = False
) -> Race:
    """Return a race the user works with."""
    race = find_race(session, slug, lock=lock)
    if race is None:
        raise _missing_race()
    check_access(session, race, user)
    return race


def check_access(session: Session, race: Race, user: SignedInUser) -> None:
    """Refuse a race the user does not work with, in the same words as a missing one."""
    is_visible = exists().where(Race.id == race.id, is_visible_to(user))
    if not session.scalar(select(is_visible)):
        raise _missing_race()


def get_stage(race: Race, number: int) -> Stage:
    stage = next((stage for stage in race.stages if stage.number == number), None)
    if stage is None:
        message = "This stage does not exist."
        raise NotFound(message)
    return stage


def _missing_race() -> NotFound:
    return NotFound("This race does not exist.")
