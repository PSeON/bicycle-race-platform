"""The worked example of docs/2-domain-modelling.md, with the same riders and times."""

import pytest

from app.domain.race import RaceData, StageType
from tests.domain.builders import (
    SPRINT_ID,
    build_race,
    build_stage,
    finish_line,
    finished,
    get_standings,
    left,
    penalty,
    places,
    sprint,
)

A, B, C, D, E = 11, 21, 31, 41, 51
FINISH = finish_line(bonuses=(10, 6, 4))


def seconds(hours: int, minutes: int, rest: int) -> int:
    return hours * 3600 + minutes * 60 + rest


@pytest.fixture
def race() -> RaceData:
    four_hours = seconds(4, 0, 0)
    five_hours = seconds(5, 0, 0)
    return build_race(
        build_stage(
            1,
            [
                finished(A, 1, four_hours),
                finished(B, 2, four_hours),
                finished(C, 3, four_hours),
                finished(D, 4, four_hours),
                finished(E, 5, four_hours + 30),
            ],
            locations=(FINISH,),
        ),
        build_stage(
            2,
            [
                finished(D, 1, seconds(0, 30, 1), 30),
                finished(B, 2, seconds(0, 30, 5), 40),
                finished(A, 3, seconds(0, 30, 12), 80),
                finished(C, 4, seconds(0, 30, 20), 10),
                finished(E, 5, seconds(0, 30, 30), 0),
            ],
            stage_type=StageType.INDIVIDUAL_TIME_TRIAL,
        ),
        build_stage(
            3,
            [
                finished(A, 1, five_hours),
                finished(B, 2, five_hours),
                finished(C, 3, five_hours + 5),
                finished(E, 4, five_hours + 60),
                left(D),
            ],
            locations=(FINISH, sprint(bonuses=(3, 2, 1))),
            passages=places(SPRINT_ID, C, E, B),
            penalties=(penalty(C, 20),),
            stage_type=StageType.MOUNTAIN,
        ),
        riders=(A, B, C, D, E),
    )


def test_general_classification_after_stage_2(race: RaceData) -> None:
    rows = get_standings(race, after_stage=2).rows

    assert [(row.rank, row.start_number, row.score, row.gap) for row in rows] == [
        (1, B, seconds(4, 29, 59), 0),
        (2, D, seconds(4, 30, 1), 2),
        (3, A, seconds(4, 30, 2), 3),
        (4, C, seconds(4, 30, 16), 17),
        (5, E, seconds(4, 31, 0), 61),
    ]


def test_general_classification_after_stage_3(race: RaceData) -> None:
    rows = get_standings(race, after_stage=3).rows

    assert [
        (row.rank, row.start_number, row.score, row.gap, row.movement) for row in rows
    ] == [
        (1, B, seconds(9, 29, 52), 0, 0),
        (2, A, seconds(9, 29, 52), 0, 1),
        (3, C, seconds(9, 30, 34), 42, 1),
        (4, E, seconds(9, 31, 58), 126, 1),
    ]
