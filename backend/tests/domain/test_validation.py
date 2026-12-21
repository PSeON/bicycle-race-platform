from dataclasses import replace

import pytest

from app.domain.race import Outcome, Passage, Progress, StageOutcome, StageType
from app.domain.validation import (
    Problem,
    find_finish_problems,
    find_passage_problems,
    find_penalty_problems,
    find_withdrawal_problems,
)
from tests.domain.builders import (
    SPRINT_ID,
    build_race,
    build_stage,
    finish_line,
    finished,
    in_order,
    left,
    penalty,
    places,
    sprint,
)

# Rider 3 left on stage 1. Stage 2 is the one being recorded.
RACE = build_race(
    build_stage(1, [finished(1, 1), finished(2, 2), left(3)]),
    build_stage(2, is_finish_recorded=False, progress=Progress.IN_PROGRESS),
)


def test_complete_finish_is_accepted() -> None:
    assert find_finish_problems(RACE, 2, [finished(1, 1), left(2)]) == []


@pytest.mark.parametrize(
    ("outcomes", "expected"),
    [
        pytest.param(
            [finished(1, 1), finished(2, 2), finished(9, 3)],
            Problem(
                index=2,
                field="start_number",
                message="Number 9 is not on the start list.",
            ),
            id="not on the start list",
        ),
        pytest.param(
            [finished(1, 1), finished(2, 2), finished(3, 3)],
            Problem(
                index=2,
                field="start_number",
                message="Number 3 left the race on stage 1.",
            ),
            id="left the race earlier",
        ),
        pytest.param(
            [finished(1, 1), finished(2, 2), finished(1, 3)],
            Problem(
                index=2,
                field="start_number",
                message="Number 1 is already used in position 1.",
            ),
            id="listed twice",
        ),
        pytest.param(
            [finished(1, 1)],
            Problem(message="These numbers have no outcome yet: 2."),
            id="rider without an outcome",
        ),
        pytest.param(
            [finished(1, 1), finished(2, 1)],
            Problem(
                index=1, field="position", message="Position 1 is used more than once."
            ),
            id="position used twice",
        ),
        pytest.param(
            [finished(1, 1), finished(2, 3)],
            Problem(message="Position 2 is missing."),
            id="position skipped",
        ),
        pytest.param(
            [finished(1, 2), finished(2, 3)],
            Problem(message="Position 1 is missing."),
            id="no winner",
        ),
        pytest.param(
            [finished(1, 0), finished(2, 1)],
            Problem(
                index=0, field="position", message="The position must be 1 or more."
            ),
            id="position below 1",
        ),
        pytest.param(
            [finished(1, 1), finished(2, 2, time=0)],
            Problem(
                index=1, field="awarded_time", message="The time must be above zero."
            ),
            id="time of zero",
        ),
        pytest.param(
            [
                finished(1, 1),
                StageOutcome(start_number=2, outcome=Outcome.FINISHED, position=2),
            ],
            Problem(index=1, field="awarded_time", message="Enter a time."),
            id="finished without a time",
        ),
        pytest.param(
            [finished(1, 1), replace(left(2), awarded_time=1000)],
            Problem(
                index=1,
                field="awarded_time",
                message="Only riders who finished have a position or time.",
            ),
            id="abandoned with a time",
        ),
        pytest.param(
            [finished(1, 1), finished(2, 2, hundredths=5)],
            Problem(
                index=1,
                field="hundredths",
                message="Hundredths are recorded only in individual time trials.",
            ),
            id="hundredths outside a time trial",
        ),
    ],
)
def test_impossible_finish_is_rejected(
    outcomes: list[StageOutcome], expected: Problem
) -> None:
    assert expected in find_finish_problems(RACE, 2, outcomes)


def test_hundredths_in_a_time_trial_are_from_0_to_99() -> None:
    race = build_race(
        build_stage(
            1, stage_type=StageType.INDIVIDUAL_TIME_TRIAL, is_finish_recorded=False
        ),
        riders=(1, 2),
    )

    problems = find_finish_problems(
        race, 1, [finished(1, 1, hundredths=99), finished(2, 2, hundredths=100)]
    )

    assert problems == [
        Problem(
            index=1, field="hundredths", message="Hundredths must be between 0 and 99."
        )
    ]


def test_rider_who_left_on_a_cancelled_stage_is_still_in_the_race() -> None:
    race = build_race(
        build_stage(
            1, [left(3)], is_finish_recorded=False, progress=Progress.CANCELLED
        ),
        build_stage(2, is_finish_recorded=False),
    )

    finish = [finished(1, 1), finished(2, 2), left(3, Outcome.DID_NOT_START)]
    assert find_finish_problems(race, 2, finish) == []


def test_finish_needs_the_finishes_of_all_earlier_stages() -> None:
    race = build_race(
        build_stage(1, in_order(1, 2, 3)),
        build_stage(2, is_finish_recorded=False),
        build_stage(3, is_finish_recorded=False, progress=Progress.CANCELLED),
        build_stage(4, is_finish_recorded=False),
    )

    assert find_finish_problems(race, 4, in_order(1, 2, 3)) == [
        Problem(message="Record the finish of stage 2 first, or have it cancelled.")
    ]


def test_rider_with_a_place_at_a_sprint_did_start() -> None:
    race = build_race(
        build_stage(
            1,
            locations=(finish_line(), sprint()),
            passages=places(SPRINT_ID, 2),
            is_finish_recorded=False,
        ),
        riders=(1, 2),
    )
    non_starter = left(2, Outcome.DID_NOT_START)
    expected = Problem(
        index=0,
        field="outcome",
        message="Number 2 has a place at a sprint or climb, so they started this stage.",
    )

    assert find_withdrawal_problems(race, 1, [non_starter]) == [expected]
    assert find_finish_problems(race, 1, [non_starter, finished(1, 1)]) == [expected]


def test_only_non_starters_and_abandons_are_recorded_before_the_finish() -> None:
    assert (
        find_withdrawal_problems(RACE, 2, [left(1), left(2, Outcome.DID_NOT_START)])
        == []
    )

    problems = find_withdrawal_problems(RACE, 2, [left(1, Outcome.DISQUALIFIED)])

    assert [(problem.index, problem.field) for problem in problems] == [(0, "outcome")]


@pytest.mark.parametrize(
    ("passages", "message"),
    [
        (places(SPRINT_ID, 9), "Number 9 is not on the start list."),
        (places(SPRINT_ID, 1, 3), "Number 3 left the race on stage 1."),
        (places(SPRINT_ID, 1, 2, 1), "Number 1 is already used in position 1."),
        (
            (
                Passage(location_id=SPRINT_ID, start_number=1, place=1),
                Passage(location_id=SPRINT_ID, start_number=2, place=3),
            ),
            "Place 2 is missing.",
        ),
    ],
)
def test_impossible_order_at_a_sprint_is_rejected(
    passages: tuple[Passage, ...], message: str
) -> None:
    problems = find_passage_problems(RACE, 2, passages)

    assert [problem.message for problem in problems] == [message]


def test_order_at_a_sprint_can_list_only_the_first_riders() -> None:
    assert find_passage_problems(RACE, 2, places(SPRINT_ID, 2)) == []


def test_non_starter_cannot_have_a_place_at_a_sprint() -> None:
    race = build_race(
        build_stage(1, [left(1, Outcome.DID_NOT_START)], is_finish_recorded=False)
    )

    problems = find_passage_problems(race, 1, places(SPRINT_ID, 2, 1))

    assert problems == [
        Problem(
            index=1, field="start_number", message="Number 1 did not start this stage."
        )
    ]


def test_rider_can_have_several_penalties() -> None:
    assert find_penalty_problems(RACE, 2, [penalty(1, 10), penalty(1, 20)]) == []


def test_penalty_needs_a_rider_an_amount_and_a_reason() -> None:
    problems = find_penalty_problems(
        RACE, 2, [penalty(3, 10), penalty(1, 0), replace(penalty(1, 10), reason=" ")]
    )

    assert problems == [
        Problem(
            index=0, field="start_number", message="Number 3 left the race on stage 1."
        ),
        Problem(index=1, field="amount", message="The amount must be above zero."),
        Problem(index=2, field="reason", message="Enter a reason."),
    ]


def test_finish_accepted_by_validation_can_be_calculated() -> None:
    assert find_finish_problems(build_race(build_stage(1)), 1, in_order(2, 3, 1)) == []


def test_nobody_is_faster_than_the_winner() -> None:
    outcomes = [finished(1, 1, time=1000), finished(2, 2, time=999)]

    assert find_finish_problems(RACE, 2, outcomes) == [
        Problem(
            index=1,
            field="awarded_time",
            message="This time is before the time of the winner.",
        )
    ]


def test_rider_held_up_near_the_finish_can_get_the_time_of_an_earlier_group() -> None:
    race = build_race(
        build_stage(1, is_finish_recorded=False, progress=Progress.IN_PROGRESS)
    )
    # Rider 3 crossed the line last, but was in the first group before the incident.
    held_up = replace(finished(3, 3, time=1000), recorded_time=1090)
    outcomes = [finished(1, 1, time=1000), finished(2, 2, time=1060), held_up]

    assert find_finish_problems(race, 1, outcomes) == []


@pytest.mark.parametrize(
    ("second", "third", "wrong"),
    [
        pytest.param((1010, 50), (1010, 50), None, id="equal times"),
        pytest.param((1010, 50), (1009, 90), 2, id="earlier second"),
        pytest.param((1010, 50), (1010, 49), 2, id="earlier hundredth"),
        pytest.param((999, 0), (1010, 0), 1, id="faster than the winner"),
    ],
)
def test_time_trial_is_ordered_by_time(
    second: tuple[int, int], third: tuple[int, int], wrong: int | None
) -> None:
    race = build_race(
        build_stage(
            1,
            stage_type=StageType.INDIVIDUAL_TIME_TRIAL,
            is_finish_recorded=False,
            progress=Progress.IN_PROGRESS,
        )
    )
    outcomes = [
        finished(1, 1, 1000, 10),
        finished(2, 2, *second),
        finished(3, 3, *third),
    ]

    problems = find_finish_problems(race, 1, outcomes)

    assert [(problem.index, problem.field) for problem in problems] == (
        [] if wrong is None else [(wrong, "awarded_time")]
    )
