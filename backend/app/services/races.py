"""Finds races for signed-in users."""

from sqlalchemy.orm import Session

from app.data.models import Race, Role, Stage
from app.data.races import find_race
from app.services.accounts import SignedInUser
from app.services.errors import NotFound


def get_race(
    session: Session, slug: str, *, user: SignedInUser, lock: bool = False
) -> Race:
    """Return a race. Only organisers learn that a draft exists (SEC-2)."""
    race = find_race(session, slug, lock=lock)
    if race is None or not (race.is_published or user.role is Role.ORGANISER):
        message = "This race does not exist."
        raise NotFound(message)
    return race


def get_stage(race: Race, number: int) -> Stage:
    stage = next((stage for stage in race.stages if stage.number == number), None)
    if stage is None:
        message = "This stage does not exist."
        raise NotFound(message)
    return stage
