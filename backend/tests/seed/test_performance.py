from itertools import pairwise
from random import Random

import pytest

from app.domain.race import Outcome, StageType
from app.seed.performance import disqualify, invent_strengths, ride_stage
from tests.domain.builders import in_order, left

RNG_SEED = 1


def ride(stage_type: StageType) -> list[tuple[int, int, int]]:
    """Return position, recorded time and awarded time of 70 riders."""
    rng = Random(RNG_SEED)  # noqa: S311 - not for security
    riders = [
        invent_strengths(rng, start_number=number, role=number % 7)
        for number in range(1, 71)
    ]
    outcomes = ride_stage(rng, stage_type, tenths=1500, riders=riders)
    return [
        (o.position or 0, o.recorded_time or 0, o.awarded_time or 0) for o in outcomes
    ]


@pytest.mark.parametrize("stage_type", list(StageType))
def test_results_are_consistent_and_repeatable(stage_type: StageType) -> None:
    results = ride(stage_type)

    assert results == ride(stage_type)
    assert [position for position, _, _ in results] == list(range(1, 71))
    for (_, recorded, awarded), (_, next_recorded, next_awarded) in pairwise(results):
        assert recorded <= next_recorded
        assert awarded <= next_awarded
        assert awarded <= recorded
    assert 2.5 * 3600 < results[0][1] < 5 * 3600


def test_types_of_stages_differ() -> None:
    def count_groups(stage_type: StageType) -> int:
        return len({awarded for _, _, awarded in ride(stage_type)})

    assert count_groups(StageType.FLAT) < 5
    assert count_groups(StageType.MOUNTAIN) > 30


def test_riders_behind_a_disqualified_one_move_up() -> None:
    outcomes = disqualify([*in_order(1, 2, 3), left(4)], 2)

    assert [(o.start_number, o.position) for o in outcomes] == [
        (1, 1),
        (3, 2),
        (4, None),
        (2, None),
    ]
    assert outcomes[-1].outcome is Outcome.DISQUALIFIED
