from datetime import date, timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import ChangeLogEntry, Race, ResultSet, Role, Stage
from app.domain.race import Outcome, Progress, ResultStatus
from app.seed.courses import TOUR_STAGES
from app.seed.races import (
    add_seed_races,
    find_last_sunday,
    find_next_edition,
    has_races,
)
from app.seed.teams import SEED_TEAMS
from app.services.accounts import SignedInUser, create_account, to_signed_in_user
from app.services.public_races import (
    get_race_page,
    get_stage_page,
    list_races,
)

ORGANISER = SignedInUser(id=1, name="Test", role=Role.ORGANISER)
COMMISSAIRE = SignedInUser(id=2, name="Test", role=Role.COMMISSAIRE)


def seed(session: Session, today: date) -> None:
    other = create_account(
        session, username="other", name="Other", role=Role.ORGANISER, password_hash=""
    )
    session.flush()
    add_seed_races(
        session,
        today=today,
        organiser=ORGANISER,
        other_organiser=to_signed_in_user(other),
        commissaire=COMMISSAIRE,
    )


# On the second date, the tour starts on 29 February, which next year does not have.
@pytest.mark.parametrize("today", [date(2026, 12, 20), date(2028, 3, 5)])
def test_seed_data_shows_every_state_of_a_race(
    sessions: sessionmaker[Session], accounts: None, today: date
) -> None:
    with sessions.begin() as session:
        assert not has_races(session)
        seed(session, today)
        assert has_races(session)

    with sessions() as session:
        listed = list_races(session)
        assert [one.leader is not None for one in listed] == [
            True,
            False,
            False,
            True,
        ]
        tour, other_classic, next_classic, last_classic = (one.race for one in listed)
        assert [race.progress for race in (tour, next_classic, last_classic)] == [
            Progress.IN_PROGRESS,
            Progress.UPCOMING,
            Progress.FINISHED,
        ]
        assert next_classic.series_id == last_classic.series_id is not None
        assert other_classic.owner_id not in (None, tour.owner_id)
        assert next_classic.start_date > today > last_classic.start_date
        drafts = session.scalar(
            select(func.count()).select_from(Race).where(~Race.is_published)
        )
        assert drafts == 1

        page = get_race_page(session, tour.slug)
        statuses = [
            stage.results.status if stage.results else None
            for stage in page.race.stages
        ]
        official, corrected = ResultStatus.OFFICIAL, ResultStatus.CORRECTED
        assert statuses == [
            official,
            corrected,
            official,
            official,
            ResultStatus.PROVISIONAL,
            *[None] * 3,
        ]
        # Today is a rest day, so the next stage is still to come.
        days = [stage.date for stage in page.race.stages]
        assert days[4] == today - timedelta(days=1)
        assert days[5] == today + timedelta(days=1)
        assert page.latest_standings is not None
        assert len(page.latest_standings.standings) == 4

        corrected_stage = get_stage_page(session, tour.slug, 2).results
        assert corrected_stage is not None
        outcomes = {outcome.outcome for outcome in corrected_stage.outcomes}
        assert outcomes == {Outcome.FINISHED, Outcome.ABANDONED, Outcome.DISQUALIFIED}


def test_everything_happens_in_order(
    sessions: sessionmaker[Session], accounts: None
) -> None:
    today = date(2026, 12, 20)
    with sessions.begin() as session:
        seed(session, today)

    with sessions() as session:
        for race_id in session.scalars(select(Race.id)):
            moments = session.scalars(
                select(ChangeLogEntry.at)
                .where(ChangeLogEntry.race_id == race_id)
                .order_by(ChangeLogEntry.id)
            ).all()
            assert moments == sorted(moments)
            assert moments[-1].date() < today
        changes = session.execute(
            select(Stage.date, ResultSet.last_changed_at).join(
                ResultSet, ResultSet.stage_id == Stage.id
            )
        )
        assert all(changed.date() == day for day, changed in changes)


def test_next_edition_is_a_sunday_of_the_next_year() -> None:
    for days in range(0, 7 * 60 * 52, 7):
        last = find_last_sunday(date(2026, 1, 1) + timedelta(days=days))
        following = find_next_edition(last)
        assert last.weekday() == following.weekday() == 6
        assert following.year == last.year + 1


def test_seed_names_and_numbers_are_unique() -> None:
    riders = [rider.name for team in SEED_TEAMS for rider in team.riders]
    numbers = {
        team * 10 + role
        for team in range(1, len(SEED_TEAMS) + 1)
        for role in range(1, 8)
    }

    assert len(set(riders)) == len(riders) == len(numbers)
    assert len({team.name for team in SEED_TEAMS}) == len(SEED_TEAMS)
    for stage in TOUR_STAGES:
        assert stage.departures.keys() <= numbers
