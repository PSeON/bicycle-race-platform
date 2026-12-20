"""Creates and changes teams and riders, who exist independently of races."""

from dataclasses import asdict, dataclass
from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data.models import Race, Rider, StartListEntry, Team, TeamEntry
from app.services.accounts import SignedInUser
from app.services.errors import InvalidInput, NotFound
from app.services.setup_changes import (
    get_differences,
    lock_races,
    lock_setup,
    record_shared_change,
)
from app.services.slugs import create_unique_slug


@dataclass(frozen=True, slots=True, kw_only=True)
class TeamDetails:
    name: str
    code: str
    country: str


@dataclass(frozen=True, slots=True, kw_only=True)
class RiderDetails:
    name: str
    nationality: str
    date_of_birth: date


def get_teams(session: Session) -> list[Team]:
    return list(session.scalars(select(Team).order_by(Team.name, Team.id)))


def get_riders(session: Session) -> list[Rider]:
    return list(session.scalars(select(Rider).order_by(Rider.name, Rider.id)))


def create_team(
    session: Session, *, details: TeamDetails, by: SignedInUser, now: datetime
) -> Team:
    lock_setup(session)
    _check_team(session, details)
    slug = create_unique_slug(details.name, set(session.scalars(select(Team.slug))))
    team = Team(slug=slug, **asdict(details))
    session.add(team)
    session.flush()
    record_shared_change(
        session,
        [],
        by=by,
        now=now,
        action=f"created the team {team.name}",
        new=asdict(details),
    )
    return team


def update_team(
    session: Session,
    *,
    team_id: int,
    details: TeamDetails,
    by: SignedInUser,
    now: datetime,
) -> Team:
    """Change a team in every race it takes part in. Its address stays the same."""
    lock_setup(session)
    team = session.get(Team, team_id)
    if team is None:
        message = "This team does not exist."
        raise NotFound(message)
    _check_team(session, details, team_id=team_id)
    current = TeamDetails(name=team.name, code=team.code, country=team.country)
    old, new = get_differences(asdict(current), asdict(details))
    if new:
        races = select(TeamEntry.race_id).where(TeamEntry.team_id == team_id)
        race_ids = lock_races(session, Race.id.in_(races))
        record_shared_change(
            session,
            race_ids,
            by=by,
            now=now,
            action=f"changed the team {team.name}",
            old=old,
            new=new,
        )
        for name, value in asdict(details).items():
            setattr(team, name, value)
    return team


def create_rider(
    session: Session, *, details: RiderDetails, by: SignedInUser, now: datetime
) -> Rider:
    lock_setup(session)
    _check_rider(session, details, now)
    slug = create_unique_slug(details.name, set(session.scalars(select(Rider.slug))))
    rider = Rider(slug=slug, **asdict(details))
    session.add(rider)
    session.flush()
    record_shared_change(
        session,
        [],
        by=by,
        now=now,
        action=f"created the rider {rider.name}",
        new=asdict(details),
    )
    return rider


def update_rider(
    session: Session,
    *,
    rider_id: int,
    details: RiderDetails,
    by: SignedInUser,
    now: datetime,
) -> Rider:
    """Change a rider in every race they take part in. Their address stays the same."""
    lock_setup(session)
    rider = session.get(Rider, rider_id)
    if rider is None:
        message = "This rider does not exist."
        raise NotFound(message)
    _check_rider(session, details, now, rider_id=rider_id)
    current = RiderDetails(
        name=rider.name,
        nationality=rider.nationality,
        date_of_birth=rider.date_of_birth,
    )
    old, new = get_differences(asdict(current), asdict(details))
    if new:
        races = select(StartListEntry.race_id).where(
            StartListEntry.rider_id == rider_id
        )
        race_ids = lock_races(session, Race.id.in_(races))
        record_shared_change(
            session,
            race_ids,
            by=by,
            now=now,
            action=f"changed the rider {rider.name}",
            old=old,
            new=new,
        )
        for name, value in asdict(details).items():
            setattr(rider, name, value)
    return rider


def _check_team(
    session: Session, details: TeamDetails, *, team_id: int | None = None
) -> None:
    query = select(Team.id).where(Team.name == details.name)
    if team_id is not None:
        query = query.where(Team.id != team_id)
    if session.scalar(query) is not None:
        raise InvalidInput([(("name",), "Another team has this name.")])


def _check_rider(
    session: Session,
    details: RiderDetails,
    now: datetime,
    *,
    rider_id: int | None = None,
) -> None:
    if details.date_of_birth >= now.date():
        raise InvalidInput([(("date_of_birth",), "This date is in the future.")])
    # Two riders can share a name, but hardly a birthday as well.
    query = select(Rider.id).where(
        Rider.name == details.name, Rider.date_of_birth == details.date_of_birth
    )
    if rider_id is not None:
        query = query.where(Rider.id != rider_id)
    if session.scalar(query) is not None:
        message = "A rider with this name and date of birth already exists."
        raise InvalidInput([(("name",), message)])
