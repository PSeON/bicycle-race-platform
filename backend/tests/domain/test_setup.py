from dataclasses import replace
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest

from app.domain.race import ClimbCategory, LocationKind, RaceFormat, StageType
from app.domain.setup import (
    LocationDetails,
    RaceDetails,
    StageDetails,
    find_publishing_problems,
    find_race_problems,
    find_stage_problems,
)

FIRST_DAY = date(2026, 7, 1)
LAST_DAY = date(2026, 7, 3)
RACE = RaceDetails(
    name="Tour",
    format=RaceFormat.STAGE_RACE,
    start_date=FIRST_DAY,
    end_date=LAST_DAY,
)
SPRINT = LocationDetails(
    kind=LocationKind.SPRINT, name="S", km=Decimal(50), points=(20, 17), bonuses=(3, 2)
)
CLIMB = LocationDetails(
    kind=LocationKind.CLIMB,
    name="C",
    km=Decimal(80),
    points=(10, 8),
    climb_category=ClimbCategory.FIRST,
)
STAGE = StageDetails(
    date=FIRST_DAY,
    start_time=datetime(2026, 7, 1, 10, tzinfo=UTC),
    start_city="A",
    start_country="FRA",
    finish_city="B",
    finish_country="FRA",
    distance_km=Decimal(100),
    type=StageType.FLAT,
    finish_points=(50, 30, 30),
    finish_bonuses=(10, 6, 4),
    locations=(SPRINT, CLIMB),
)


def get_places(details: StageDetails) -> list[str]:
    problems = find_stage_problems(details, race_start=FIRST_DAY, race_end=LAST_DAY)
    return [".".join(map(str, place)) for place, _ in problems]


def test_valid_setup_has_no_problems() -> None:
    assert get_places(STAGE) == []
    assert find_race_problems(RACE, [FIRST_DAY, LAST_DAY]) == []


@pytest.mark.parametrize(
    ("changes", "place"),
    [
        ({"date": date(2026, 6, 30)}, "date"),
        ({"date": date(2026, 7, 4)}, "date"),
        ({"start_time": datetime(2026, 7, 3, 0, tzinfo=UTC)}, "start_time"),
        ({"finish_points": (10, 20)}, "finish_points"),
        ({"finish_bonuses": (10, 0)}, "finish_bonuses"),
    ],
)
def test_mistake_in_a_stage_is_found(changes: dict[str, Any], place: str) -> None:
    assert place in get_places(replace(STAGE, **changes))


def test_start_can_be_on_the_next_day_in_utc() -> None:
    start = datetime(2026, 7, 2, 1, tzinfo=UTC)

    assert get_places(replace(STAGE, start_time=start)) == []


def test_time_trials_have_no_bonuses() -> None:
    stage = replace(STAGE, type=StageType.INDIVIDUAL_TIME_TRIAL, locations=())

    assert get_places(stage) == ["finish_bonuses"]
    assert get_places(replace(stage, finish_bonuses=())) == []


def test_sprint_bonuses_need_finish_bonuses() -> None:
    assert get_places(replace(STAGE, finish_bonuses=())) == ["locations.0.bonuses"]


def test_only_three_sprints_award_bonuses() -> None:
    without_bonuses = replace(SPRINT, bonuses=())

    assert get_places(replace(STAGE, locations=(*[SPRINT] * 3, without_bonuses))) == []
    assert get_places(replace(STAGE, locations=(SPRINT,) * 4)) == [
        "locations.3.bonuses"
    ]


@pytest.mark.parametrize(
    ("location", "field"),
    [
        (replace(CLIMB, bonuses=(3,)), "bonuses"),
        (replace(CLIMB, climb_category=None), "climb_category"),
        (replace(SPRINT, climb_category=ClimbCategory.FIRST), "climb_category"),
        (replace(SPRINT, km=Decimal("100.1")), "km"),
        (replace(SPRINT, points=(1, 2)), "points"),
    ],
)
def test_mistake_in_a_sprint_or_climb_is_found(
    location: LocationDetails, field: str
) -> None:
    assert get_places(replace(STAGE, locations=(location,))) == [f"locations.0.{field}"]


@pytest.mark.parametrize(
    ("details", "stage_dates", "field"),
    [
        (replace(RACE, end_date=date(2026, 6, 30)), [], "end_date"),
        (RACE, [date(2026, 6, 30)], "start_date"),
        (RACE, [date(2026, 7, 4)], "end_date"),
        (replace(RACE, format=RaceFormat.CLASSIC), [FIRST_DAY, LAST_DAY], "format"),
    ],
)
def test_mistake_in_a_race_is_found(
    details: RaceDetails, stage_dates: list[date], field: str
) -> None:
    assert [place for place, _ in find_race_problems(details, stage_dates)] == [
        (field,)
    ]


def test_publishing_needs_a_stage_and_riders() -> None:
    def count(stage_count: int, teams: list[tuple[str, int]]) -> int:
        return len(
            find_publishing_problems(
                RaceFormat.STAGE_RACE, stage_count=stage_count, teams=teams
            )
        )

    assert count(1, [("Alpha", 8)]) == 0
    assert count(0, []) == 2
    assert count(1, [("Alpha", 8), ("Beta", 0)]) == 1
