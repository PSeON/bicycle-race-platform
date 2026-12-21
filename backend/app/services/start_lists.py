"""Saves the teams and riders of a race."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.data.models import Race, Rider, StartListEntry, Team, TeamEntry
from app.domain.setup import FieldProblem
from app.services.accounts import SignedInUser
from app.services.errors import InvalidInput, WrongStatus
from app.services.setup_changes import (
    check_not_started,
    get_publishing_problems,
    get_race_for_setup,
    record_change,
    reload_race,
)


@dataclass(frozen=True, slots=True, kw_only=True)
class RiderEntry:
    rider_id: int
    start_number: int


@dataclass(frozen=True, slots=True, kw_only=True)
class TeamRoster:
    team_id: int
    riders: tuple[RiderEntry, ...] = ()


def save_start_list(
    session: Session,
    *,
    slug: str,
    teams: Sequence[TeamRoster],
    by: SignedInUser,
    now: datetime,
) -> Race:
    """Replace the whole start list, until the first stage starts."""
    race = get_race_for_setup(session, slug, by=by)
    check_not_started(race, "The start list")
    _check_start_list(session, teams)

    old = _to_log(race)
    # No results can refer to these rows yet, so replacing them all is safe.
    session.execute(delete(TeamEntry).where(TeamEntry.race_id == race.id))
    session.add_all(
        TeamEntry(
            race_id=race.id,
            team_id=team.team_id,
            riders=[
                StartListEntry(
                    race_id=race.id,
                    rider_id=entry.rider_id,
                    start_number=entry.start_number,
                )
                for entry in team.riders
            ],
        )
        for team in teams
    )
    race = reload_race(session, slug)
    problems = get_publishing_problems(race)
    if race.is_published and problems:
        raise WrongStatus(" ".join(problems))

    new = _to_log(race)
    if new != old:
        record_change(
            session,
            race,
            by=by,
            now=now,
            action="changed the start list" if old else "added the start list",
            old=old or None,
            new=new,
        )
        session.flush()
    return race


def _check_start_list(session: Session, teams: Sequence[TeamRoster]) -> None:
    team_ids = {team.team_id for team in teams}
    rider_ids = {entry.rider_id for team in teams for entry in team.riders}
    team_names = {
        team.id: team.name
        for team in session.scalars(select(Team).where(Team.id.in_(team_ids)))
    }
    rider_names = {
        rider.id: rider.name
        for rider in session.scalars(select(Rider).where(Rider.id.in_(rider_ids)))
    }
    problems: list[FieldProblem] = []
    seen_teams: set[int] = set()
    rider_teams: dict[int, str] = {}
    number_owners: dict[int, str] = {}

    for team_index, team in enumerate(teams):
        place = ("teams", team_index)
        team_name = team_names.get(team.team_id)
        if team_name is None:
            problems.append(((*place, "team_id"), "This team does not exist."))
        elif team.team_id in seen_teams:
            problems.append(
                ((*place, "team_id"), f"{team_name} is already in the race.")
            )
        seen_teams.add(team.team_id)

        for rider_index, entry in enumerate(team.riders):
            rider_place = (*place, "riders", rider_index)
            rider_name = rider_names.get(entry.rider_id)
            if rider_name is None:
                problems.append(
                    ((*rider_place, "rider_id"), "This rider does not exist.")
                )
                continue
            if entry.rider_id in rider_teams:
                message = f"{rider_name} is already in {rider_teams[entry.rider_id]}."
                problems.append(((*rider_place, "rider_id"), message))
            if entry.start_number in number_owners:
                owner = number_owners[entry.start_number]
                message = f"Number {entry.start_number} is already used by {owner}."
                problems.append(((*rider_place, "start_number"), message))
            rider_teams.setdefault(entry.rider_id, team_name or "another team")
            number_owners.setdefault(entry.start_number, rider_name)
    if problems:
        raise InvalidInput(problems)


def _to_log(race: Race) -> dict[str, object]:
    """Return team names with their riders by start number, in a fixed order."""
    return {
        entry.team.name: {
            str(rider.start_number): rider.rider.name
            for rider in sorted(entry.riders, key=lambda rider: rider.start_number)
        }
        for entry in sorted(race.team_entries, key=lambda entry: entry.team.name)
    }
