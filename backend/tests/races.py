"""Adds a small race to the database for tests."""

from collections.abc import Mapping
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import (
    Race,
    Rider,
    Role,
    ScoringLocation,
    Stage,
    StartListEntry,
    Team,
    TeamEntry,
    User,
)
from app.domain.race import (
    ClimbCategory,
    LocationKind,
    Progress,
    RaceFormat,
    StageType,
)

SLUG = "test-tour"
RIDERS = (1, 2, 3, 4)
FIRST_DAY = date(2026, 7, 1)


def add_race(
    sessions: sessionmaker[Session],
    *,
    slug: str = SLUG,
    is_published: bool = True,
    progress: Mapping[int, Progress] | None = None,
) -> None:
    """Add a race of three stages. They are all finished, unless stated otherwise.

    Each stage has a sprint, a climb and a finish, in this order. The race belongs to the first
    organiser, and every commissaire can record its results.
    """
    stage_progress = {number: Progress.FINISHED for number in (1, 2, 3)}
    stage_progress.update(progress or {})
    race = Race(
        slug=slug,
        name="Test Tour",
        format=RaceFormat.STAGE_RACE,
        start_date=FIRST_DAY,
        end_date=FIRST_DAY + timedelta(days=2),
        is_published=is_published,
        progress=Progress.IN_PROGRESS,
        stages=[
            _build_stage(number, state) for number, state in stage_progress.items()
        ],
    )
    with sessions.begin() as session:
        users = session.scalars(select(User).order_by(User.id)).all()
        race.owner = next((u for u in users if u.role is Role.ORGANISER), None)
        race.commissaires = [u for u in users if u.role is Role.COMMISSAIRE]
        session.add(race)
        session.flush()
        team = Team(slug=f"{slug}-team", name="Team", code="TEA", country="FRA")
        entry = TeamEntry(race_id=race.id, team=team)
        entry.riders = [
            StartListEntry(
                race_id=race.id,
                start_number=number,
                rider=Rider(
                    slug=f"{slug}-rider-{number}",
                    name=f"Rider {number}",
                    nationality="FRA",
                    date_of_birth=date(1995, 1, number),
                ),
            )
            for number in RIDERS
        ]
        session.add(entry)


def _build_stage(number: int, progress: Progress) -> Stage:
    day = FIRST_DAY + timedelta(days=number - 1)
    return Stage(
        number=number,
        date=day,
        start_time=datetime(day.year, day.month, day.day, 10, tzinfo=UTC),
        start_city="Start",
        start_country="FRA",
        finish_city="Finish",
        finish_country="FRA",
        distance_km=Decimal(100),
        type=StageType.FLAT,
        progress=progress,
        locations=[
            ScoringLocation(
                kind=LocationKind.SPRINT,
                name="Sprint",
                km=Decimal(30),
                points=[20, 17],
                bonuses=[3, 2],
            ),
            ScoringLocation(
                kind=LocationKind.CLIMB,
                name="Climb",
                km=Decimal(60),
                climb_category=ClimbCategory.FIRST,
                points=[10, 8],
                bonuses=[],
            ),
            ScoringLocation(
                kind=LocationKind.FINISH,
                name="Finish",
                km=Decimal(100),
                points=[50, 30],
                bonuses=[10, 6],
            ),
        ],
    )
