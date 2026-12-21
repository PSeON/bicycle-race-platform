"""Creates and changes teams and riders, who exist independently of races."""

from dataclasses import asdict, dataclass
from datetime import date, datetime

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app.data.models import Race, Rider, StartListEntry, Team, TeamEntry
from app.data.races import to_race_data
from app.services.accounts import SignedInUser
from app.services.errors import InvalidInput, NotFound, WrongStatus
from app.services.races import check_not_shared, is_known_to, is_run_by_others
from app.services.setup_changes import (
    get_differences,
    lock_races,
    lock_setup,
    record_shared_change,
    reload_race,
)
from app.services.slugs import create_unique_slug
from app.services.standings import replace_standings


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


@dataclass(frozen=True, slots=True, kw_only=True)
class TeamSummary:
    team: Team
    # Riders on its start list in its latest race, by first day.
    rider_count: int
    # Deleting it would then make it anonymous instead.
    is_in_published_race: bool
    # False if it is also in a race of another organiser.
    can_change: bool


@dataclass(frozen=True, slots=True, kw_only=True)
class RiderSummary:
    rider: Rider
    # Their team in their latest race, by first day.
    team_name: str | None
    is_in_published_race: bool
    can_change: bool


def get_teams(session: Session, *, user: SignedInUser) -> list[TeamSummary]:
    """Return all teams that are not anonymous, with what a list shows about them.

    Drafts of other organisers do not show in it.
    """
    latest = (
        select(TeamEntry.team_id, TeamEntry.id)
        .join(Race)
        .where(is_known_to(user))
        .ext(distinct_on(TeamEntry.team_id))
        .order_by(TeamEntry.team_id, Race.start_date.desc(), Race.id.desc())
        .subquery()
    )
    rider_counts = dict(
        session.execute(
            select(latest.c.team_id, func.count(StartListEntry.id))
            .join(StartListEntry, StartListEntry.team_entry_id == latest.c.id)
            .group_by(latest.c.team_id)
        ).all()
    )
    published = set(
        session.scalars(select(TeamEntry.team_id).join(Race).where(Race.is_published))
    )
    locked = set(
        session.scalars(
            select(TeamEntry.team_id).join(Race).where(is_run_by_others(user))
        )
    )
    teams = session.scalars(
        select(Team).where(Team.is_anonymous.is_(False)).order_by(Team.name, Team.id)
    )
    return [
        TeamSummary(
            team=team,
            rider_count=rider_counts.get(team.id, 0),
            is_in_published_race=team.id in published,
            can_change=team.id not in locked,
        )
        for team in teams
    ]


def get_riders(session: Session, *, user: SignedInUser) -> list[RiderSummary]:
    """Return all riders who are not anonymous, with what a list shows about them.

    Drafts of other organisers do not show in it.
    """
    team_names = dict(
        session.execute(
            select(StartListEntry.rider_id, Team.name)
            .join(TeamEntry, TeamEntry.id == StartListEntry.team_entry_id)
            .join(Team, Team.id == TeamEntry.team_id)
            .join(Race, Race.id == StartListEntry.race_id)
            .where(is_known_to(user))
            .ext(distinct_on(StartListEntry.rider_id))
            .order_by(StartListEntry.rider_id, Race.start_date.desc(), Race.id.desc())
        ).all()
    )
    published = set(
        session.scalars(
            select(StartListEntry.rider_id)
            .join(Race, Race.id == StartListEntry.race_id)
            .where(Race.is_published)
        )
    )
    locked = set(
        session.scalars(
            select(StartListEntry.rider_id)
            .join(Race, Race.id == StartListEntry.race_id)
            .where(is_run_by_others(user))
        )
    )
    riders = session.scalars(
        select(Rider)
        .where(Rider.is_anonymous.is_(False))
        .order_by(Rider.name, Rider.id)
    )
    return [
        RiderSummary(
            rider=rider,
            team_name=team_names.get(rider.id),
            is_in_published_race=rider.id in published,
            can_change=rider.id not in locked,
        )
        for rider in riders
    ]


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
    if team.is_anonymous:
        message = "This team was deleted. Only its results remain."
        raise WrongStatus(message)
    _check_team(session, details, team_id=team_id)
    current = TeamDetails(name=team.name, code=team.code, country=team.country)
    old, new = get_differences(asdict(current), asdict(details))
    if new:
        races = select(TeamEntry.race_id).where(TeamEntry.team_id == team_id)
        race_ids = lock_races(session, Race.id.in_(races))
        check_not_shared(session, race_ids, by=by, what="team")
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
    if rider.is_anonymous:
        message = "This rider was deleted. Only their results remain."
        raise WrongStatus(message)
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
        check_not_shared(session, race_ids, by=by, what="rider")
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
        if "date_of_birth" in new:
            _update_youth_standings(session, race_ids)
    return rider


def _update_youth_standings(session: Session, race_ids: list[int]) -> None:
    """Calculate again, because the date of birth decides who is in the youth classification."""
    slugs = select(Race.slug).where(
        Race.id.in_(race_ids), Race.youth_born_on_or_after.is_not(None)
    )
    for slug in session.scalars(slugs).all():
        race = reload_race(session, slug)
        replace_standings(session, race, to_race_data(race))


def _check_team(
    session: Session, details: TeamDetails, *, team_id: int | None = None
) -> None:
    query = select(Team.id).where(
        Team.name == details.name, Team.is_anonymous.is_(False)
    )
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
        Rider.name == details.name,
        Rider.date_of_birth == details.date_of_birth,
        Rider.is_anonymous.is_(False),
    )
    if rider_id is not None:
        query = query.where(Rider.id != rider_id)
    if session.scalar(query) is not None:
        message = "A rider with this name and date of birth already exists."
        raise InvalidInput([(("name",), message)])
