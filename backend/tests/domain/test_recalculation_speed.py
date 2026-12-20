from datetime import date
from random import Random
from time import perf_counter

from app.domain.race import ClimbCategory, RaceData
from app.domain.standings import calculate_standings
from tests.domain.builders import (
    SPRINT_ID,
    build_race,
    build_stage,
    climb,
    finish_line,
    finished,
    places,
    sprint,
)

STAGES = 21
RIDERS = 180


def build_full_size_race() -> RaceData:
    random = Random(1)  # noqa: S311 - repeatable test data, not a secret
    numbers = list(range(1, RIDERS + 1))
    stages = []
    for stage_number in range(1, STAGES + 1):
        finish = random.sample(numbers, RIDERS)
        stages.append(
            build_stage(
                stage_number,
                [
                    finished(number, position, 15_000 + position)
                    for position, number in enumerate(finish, start=1)
                ],
                locations=(
                    finish_line(points=tuple(range(50, 0, -2)), bonuses=(10, 6, 4)),
                    sprint(points=tuple(range(20, 0, -1)), bonuses=(3, 2, 1)),
                    *(
                        climb((10, 8, 6, 4, 2, 1), category, location_id=10 + index)
                        for index, category in enumerate(ClimbCategory)
                    ),
                ),
                passages=places(SPRINT_ID, *random.sample(numbers, 20))
                + tuple(
                    passage
                    for index in range(len(ClimbCategory))
                    for passage in places(10 + index, *random.sample(numbers, 6))
                ),
            )
        )
    return build_race(*stages, riders=numbers, youth_born_on_or_after=date(1990, 1, 1))


def test_full_size_race_is_recalculated_within_a_second() -> None:
    race = build_full_size_race()

    start = perf_counter()
    standings = calculate_standings(race)
    duration = perf_counter() - start

    assert len(standings) == STAGES * 4
    assert duration < 1, f"Took {duration:.2f} seconds"
