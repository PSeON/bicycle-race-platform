"""Deletes races, teams and riders, also after publishing (PRV-6).

A team or rider with a place on the start list of a published race becomes anonymous instead:
removing them would move every rider behind them, and change confirmed results for reasons
that have nothing to do with the race.
"""

from collections.abc import Iterable
from datetime import date, datetime, timedelta
from enum import StrEnum

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.data.models import Race, Rider, StartListEntry, Team, TeamEntry
from app.services.accounts import SignedInUser
from app.services.change_log import add_log_entry, detach_race, remove_personal_data
from app.services.errors import NotFound
from app.services.races import check_not_shared
from app.services.setup_changes import (
    get_race_for_setup,
    lock_races,
    lock_setup,
    raise_series_versions,
    record_shared_change,
)

REMOVED_RIDER = "Removed rider"
REMOVED_TEAM = "Removed team"
# The stand-in birthday of an anonymous rider in races without a youth classification.
_NO_YOUTH_LIMIT = date(1900, 1, 1)


class Effect(StrEnum):
    DELETED = "deleted"
    ANONYMISED = "anonymised"


def delete_race(
    session: Session,
    *,
    slug: str,
    with_competitors: bool,
    by: SignedInUser,
    now: datetime,
) -> list[str]:
    """Delete a race with everything in it. Its change log entries stay, with its name.

    With competitors, also delete its teams and riders that are in no other race. Return the
    names of those deleted.
    """
    race = get_race_for_setup(session, slug, by=by)
    team_ids = _only_in(session, TeamEntry.team_id, TeamEntry.race_id, race.id)
    rider_ids = _only_in(
        session, StartListEntry.rider_id, StartListEntry.race_id, race.id
    )

    detach_race(session, race)
    add_log_entry(
        session,
        race_id=None,
        race_name=race.name,
        by=by,
        now=now,
        action=f"deleted the race {race.name}",
        old_value={
            "name": race.name,
            "format": race.format,
            "start_date": race.start_date.isoformat(),
            "end_date": race.end_date.isoformat(),
            "is_published": race.is_published,
        },
    )
    raise_series_versions(session, (race.series_id,), except_race_id=race.id)
    session.execute(
        delete(Race)
        .where(Race.id == race.id)
        .execution_options(synchronize_session=False)
    )
    session.expunge_all()

    deleted: list[str] = []
    if with_competitors:
        for team_id in team_ids:
            deleted.append(_delete_team(session, team_id, by=by, now=now)[0])
        for rider_id in rider_ids:
            deleted.append(_delete_rider(session, rider_id, by=by, now=now)[0])
    return deleted


def delete_team(
    session: Session, *, team_id: int, by: SignedInUser, now: datetime
) -> Effect:
    lock_setup(session)
    return _delete_team(session, team_id, by=by, now=now)[1]


def delete_rider(
    session: Session, *, rider_id: int, by: SignedInUser, now: datetime
) -> Effect:
    lock_setup(session)
    return _delete_rider(session, rider_id, by=by, now=now)[1]


def _delete_team(
    session: Session, team_id: int, *, by: SignedInUser, now: datetime
) -> tuple[str, Effect]:
    team = session.get(Team, team_id)
    if team is None:
        message = "This team does not exist."
        raise NotFound(message)
    name = team.name
    entries = select(TeamEntry.race_id).where(TeamEntry.team_id == team_id)
    race_ids = lock_races(session, Race.id.in_(entries))
    check_not_shared(session, race_ids, by=by, what="team")
    published = _published(session, race_ids)
    drafts = [race_id for race_id in race_ids if race_id not in published]

    if not team.is_anonymous or drafts:
        record_shared_change(
            session,
            race_ids,
            by=by,
            now=now,
            action=f"deleted the details of the team {name}"
            if published
            else f"deleted the team {name}",
        )
    session.execute(
        delete(TeamEntry).where(
            TeamEntry.team_id == team_id, TeamEntry.race_id.in_(drafts)
        )
    )
    if not team.is_anonymous:
        remove_personal_data(
            session,
            name=name,
            replacement=REMOVED_TEAM,
            detail_fields=("code", "country"),
        )
    if published:
        team.name = REMOVED_TEAM
        team.code = ""
        team.country = ""
        team.slug = f"removed-team-{team.id}"
        team.is_anonymous = True
        return name, Effect.ANONYMISED
    session.execute(delete(Team).where(Team.id == team_id))
    return name, Effect.DELETED


def _delete_rider(
    session: Session, rider_id: int, *, by: SignedInUser, now: datetime
) -> tuple[str, Effect]:
    rider = session.get(Rider, rider_id)
    if rider is None:
        message = "This rider does not exist."
        raise NotFound(message)
    name = rider.name
    entries = select(StartListEntry.race_id).where(StartListEntry.rider_id == rider_id)
    race_ids = lock_races(session, Race.id.in_(entries))
    check_not_shared(session, race_ids, by=by, what="rider")
    published = _published(session, race_ids)
    drafts = [race_id for race_id in race_ids if race_id not in published]

    if not rider.is_anonymous or drafts:
        record_shared_change(
            session,
            race_ids,
            by=by,
            now=now,
            action=f"deleted the details of the rider {name}"
            if published
            else f"deleted the rider {name}",
        )
    # Drafts have no results, so their start lists can lose the rider.
    session.execute(
        delete(StartListEntry).where(
            StartListEntry.rider_id == rider_id, StartListEntry.race_id.in_(drafts)
        )
    )
    if not rider.is_anonymous:
        remove_personal_data(
            session,
            name=name,
            replacement=REMOVED_RIDER,
            detail_fields=("nationality", "date_of_birth"),
            exact_values=(rider.date_of_birth.isoformat(),),
        )
    if published:
        rider.date_of_birth = _stand_in_birthday(
            session, rider.date_of_birth, published
        )
        rider.name = REMOVED_RIDER
        rider.nationality = ""
        rider.slug = f"removed-rider-{rider.id}"
        rider.is_anonymous = True
        return name, Effect.ANONYMISED
    session.execute(delete(Rider).where(Rider.id == rider_id))
    return name, Effect.DELETED


def _stand_in_birthday(session: Session, born: date, race_ids: Iterable[int]) -> date:
    """Return a date that is young enough for the same youth classifications as the real one."""
    limits = [
        limit
        for limit in session.scalars(
            select(Race.youth_born_on_or_after).where(Race.id.in_(race_ids))
        )
        if limit is not None
    ]
    young_enough = [limit for limit in limits if born >= limit]
    if young_enough:
        return max(young_enough)
    if limits:
        return min(limits) - timedelta(days=1)
    return _NO_YOUTH_LIMIT


def _published(session: Session, race_ids: list[int]) -> set[int]:
    return set(
        session.scalars(select(Race.id).where(Race.id.in_(race_ids), Race.is_published))
    )


def _only_in(session: Session, column, race_column, race_id: int) -> list[int]:  # noqa: ANN001
    """Return the teams or riders of a race that take part in no other race."""
    in_race = set(session.scalars(select(column).where(race_column == race_id)))
    elsewhere = set(
        session.scalars(
            select(column).where(column.in_(in_race), race_column != race_id)
        )
    )
    return sorted(in_race - elsewhere)
