from dataclasses import replace
from datetime import date

import pytest

from app.domain.race import (
    ClimbCategory,
    Outcome,
    PenaltyType,
    Progress,
    RaceData,
    RaceFormat,
    ResultStatus,
    StageType,
)
from app.domain.standings import ClassificationKind, calculate_standings
from tests.domain.builders import (
    CLIMB_ID,
    SPRINT_ID,
    build_race,
    build_stage,
    climb,
    finish_line,
    finished,
    get_order,
    get_standings,
    in_order,
    left,
    penalty,
    places,
    sprint,
)

GENERAL = ClassificationKind.GENERAL
POINTS = ClassificationKind.POINTS
MOUNTAINS = ClassificationKind.MOUNTAINS
YOUTH = ClassificationKind.YOUTH


def get_scores(
    race: RaceData, after_stage: int, kind: ClassificationKind
) -> list[tuple[int, int, int]]:
    rows = get_standings(race, after_stage, kind).rows
    return [(row.start_number, row.score, row.gap) for row in rows]


# What counts towards each classification


def test_points_come_from_finishes_and_sprints_minus_penalties() -> None:
    race = build_race(
        build_stage(
            1,
            in_order(1, 2, 3),
            locations=(finish_line(points=(10, 8)), sprint(points=(5, 3))),
            passages=places(SPRINT_ID, 2, 3),
            penalties=(penalty(1, 4, PenaltyType.POINTS),),
        )
    )

    assert get_scores(race, 1, POINTS) == [(2, 13, 0), (1, 6, 7), (3, 3, 10)]


def test_mountains_points_come_only_from_climbs_minus_penalties() -> None:
    race = build_race(
        build_stage(
            1,
            in_order(1, 2, 3),
            locations=(finish_line(points=(50,)), climb(points=(10, 8, 6))),
            passages=places(CLIMB_ID, 3, 2, 1),
            penalties=(penalty(3, 5, PenaltyType.MOUNTAINS),),
        )
    )

    assert get_scores(race, 1, MOUNTAINS) == [(2, 8, 0), (1, 6, 2), (3, 5, 3)]
    assert get_scores(race, 1, POINTS) == [(1, 50, 0)]


def test_only_riders_with_points_are_listed() -> None:
    race = build_race(
        build_stage(
            1,
            in_order(1, 2, 3),
            locations=(finish_line(points=(10, 5)),),
            penalties=(penalty(2, 5, PenaltyType.POINTS),),
        )
    )

    assert get_order(race, 1, POINTS) == [1]
    assert get_order(race, 1, MOUNTAINS) == []


def test_time_penalty_does_not_change_points() -> None:
    race = build_race(
        build_stage(
            1,
            in_order(1, 2, 3),
            locations=(finish_line(points=(10, 5)),),
            penalties=(penalty(1, 30),),
        )
    )

    assert get_order(race, 1, GENERAL) == [2, 3, 1]
    assert get_order(race, 1, POINTS) == [1, 2]


def test_awarded_time_counts_instead_of_recorded_time() -> None:
    held_up = replace(finished(2, 2, time=1090), awarded_time=1000)
    race = build_race(
        build_stage(1, [finished(1, 1), held_up, finished(3, 3, time=1010)])
    )

    assert get_scores(race, 1, GENERAL) == [(1, 1000, 0), (2, 1000, 0), (3, 1010, 10)]


def test_youth_is_the_general_classification_limited_by_date_of_birth() -> None:
    limit = date(2001, 1, 1)
    race = build_race(
        build_stage(
            1, [finished(1, 1, 1000), finished(2, 2, 1010), finished(3, 3, 1025)]
        ),
        born={1: date(2000, 12, 31), 2: limit, 3: date(2003, 5, 5)},
        youth_born_on_or_after=limit,
    )

    assert get_scores(race, 1, YOUTH) == [(2, 1010, 0), (3, 1025, 15)]


def test_race_without_youth_limit_has_no_youth_classification() -> None:
    race = build_race(build_stage(1, in_order(1, 2, 3)))

    assert {s.kind for s in calculate_standings(race)} == {GENERAL, POINTS, MOUNTAINS}


def test_classic_has_no_classifications() -> None:
    race = build_race(build_stage(1, in_order(1, 2, 3)), race_format=RaceFormat.CLASSIC)

    assert calculate_standings(race) == []


# Which stages count


def test_stage_counts_only_once_its_finish_is_recorded() -> None:
    race = build_race(
        build_stage(1, in_order(1, 2, 3)),
        build_stage(
            2,
            [left(1)],
            locations=(finish_line(), sprint(points=(5,))),
            passages=places(SPRINT_ID, 2),
            progress=Progress.IN_PROGRESS,
            is_finish_recorded=False,
        ),
    )

    assert {s.after_stage for s in calculate_standings(race)} == {1}


def test_cancelled_stage_counts_for_nothing() -> None:
    race = build_race(
        build_stage(1, in_order(1, 2, 3)),
        build_stage(
            2,
            [finished(3, 1), finished(2, 2), left(1)],
            status=ResultStatus.PROVISIONAL,
            progress=Progress.CANCELLED,
        ),
        build_stage(3, in_order(1, 2, 3)),
    )

    assert {s.after_stage for s in calculate_standings(race)} == {1, 3}
    standings = get_standings(race, after_stage=3)
    assert standings.status is ResultStatus.OFFICIAL
    assert [(row.start_number, row.score) for row in standings.rows] == [
        (1, 2000),
        (2, 2000),
        (3, 2000),
    ]


# Riders who leave the race


@pytest.mark.parametrize(
    "outcome", [outcome for outcome in Outcome if outcome is not Outcome.FINISHED]
)
def test_rider_who_does_not_finish_leaves_all_classifications(outcome: Outcome) -> None:
    locations = (
        finish_line(points=(10, 5)),
        sprint(points=(5,)),
        climb(points=(5,)),
    )
    race = build_race(
        build_stage(
            1,
            in_order(1, 2, 3),
            locations=locations,
            passages=places(SPRINT_ID, 1) + places(CLIMB_ID, 1),
        ),
        build_stage(2, [finished(2, 1), finished(3, 2), left(1, outcome)]),
        youth_born_on_or_after=date(1990, 1, 1),
    )

    for kind in ClassificationKind:
        assert 1 in get_order(race, 1, kind)
        assert 1 not in get_order(race, 2, kind)


def test_rider_who_scores_then_abandons_keeps_others_places_unchanged() -> None:
    race = build_race(
        build_stage(
            1,
            [finished(2, 1), finished(3, 2), left(1)],
            locations=(finish_line(), sprint(points=(5, 3, 1))),
            passages=places(SPRINT_ID, 1, 2, 3),
        )
    )

    assert get_scores(race, 1, POINTS) == [(2, 3, 0), (3, 1, 2)]


def test_next_rider_leads_when_the_leader_abandons() -> None:
    race = build_race(
        build_stage(1, in_order(1, 2, 3)),
        build_stage(2, [finished(2, 1), finished(3, 2), left(1)]),
    )

    leader = get_standings(race, after_stage=2).rows[0]
    assert (leader.start_number, leader.rank, leader.gap, leader.movement) == (
        2,
        1,
        0,
        1,
    )


def test_later_results_of_a_disqualified_rider_are_ignored() -> None:
    points = finish_line(points=(10, 5, 2))
    race = build_race(
        build_stage(
            1,
            [finished(2, 1), finished(3, 2), left(1, Outcome.DISQUALIFIED)],
            locations=(points,),
        ),
        build_stage(
            2,
            in_order(1, 2, 3),
            locations=(points,),
            penalties=(penalty(1, 10),),
        ),
    )

    # Rider 1 still holds first place on stage 2, so nobody moves up there.
    assert get_scores(race, 2, POINTS) == [(2, 15, 0), (3, 7, 8)]
    assert get_order(race, 2, GENERAL) == [2, 3]


def test_missing_outcome_stops_the_calculation() -> None:
    race = build_race(build_stage(1, in_order(1, 2)))

    with pytest.raises(ValueError, match=r"Stage 1 has no outcome for riders \[3\]"):
        calculate_standings(race)


# Ties


def test_general_tie_is_broken_by_hundredths_first() -> None:
    race = build_race(
        build_stage(
            1,
            [finished(1, 1, hundredths=80), finished(2, 2, hundredths=40)],
            stage_type=StageType.INDIVIDUAL_TIME_TRIAL,
        ),
        riders=(1, 2),
    )

    assert get_order(race, 1) == [2, 1]


def test_hundredths_of_several_time_trials_are_added_up() -> None:
    trial = StageType.INDIVIDUAL_TIME_TRIAL
    race = build_race(
        build_stage(
            1,
            [finished(1, 1, hundredths=10), finished(2, 2, hundredths=60)],
            stage_type=trial,
        ),
        build_stage(
            2,
            [finished(1, 1, hundredths=90), finished(2, 2, hundredths=30)],
            stage_type=trial,
        ),
        riders=(1, 2),
    )

    assert get_order(race, 2) == [2, 1]


def test_general_tie_is_then_broken_by_the_sum_of_positions() -> None:
    race = build_race(
        build_stage(1, in_order(2, 3, 1)),
        build_stage(2, in_order(1, 2, 3)),
    )

    # Sums: rider 2 has 3, rider 1 has 4, rider 3 has 5.
    assert get_order(race, 2) == [2, 1, 3]


def test_general_tie_is_finally_broken_by_the_last_position() -> None:
    race = build_race(
        build_stage(1, in_order(1, 2)), build_stage(2, in_order(2, 1)), riders=(1, 2)
    )

    assert get_order(race, 2) == [2, 1]


def test_points_tie_is_broken_by_stage_wins_then_sprint_wins() -> None:
    locations = (finish_line(points=(6, 4, 4)), sprint(points=(2, 2)))
    by_stage_wins = build_race(
        build_stage(
            1, in_order(1, 2, 3), locations=locations, passages=places(SPRINT_ID, 2)
        )
    )
    by_sprint_wins = build_race(
        build_stage(
            1, in_order(1, 2, 3), locations=locations, passages=places(SPRINT_ID, 3, 2)
        )
    )

    assert get_scores(by_stage_wins, 1, POINTS) == [(1, 6, 0), (2, 6, 0), (3, 4, 2)]
    assert get_order(by_sprint_wins, 1, POINTS) == [1, 3, 2]


def test_points_tie_is_finally_broken_by_the_general_classification() -> None:
    race = build_race(
        build_stage(
            1,
            [finished(1, 1), finished(2, 2, 1000), finished(3, 3, 1000)],
            locations=(finish_line(points=(9, 4, 4)),),
            penalties=(penalty(2, 5),),
        )
    )

    assert get_order(race, 1, POINTS) == [1, 3, 2]


def test_mountains_tie_is_broken_by_the_hardest_climb_won() -> None:
    race = build_race(
        build_stage(
            1,
            in_order(1, 2, 3),
            locations=(
                finish_line(),
                climb(points=(5, 1), category=ClimbCategory.THIRD, location_id=3),
                climb(
                    points=(5, 1), category=ClimbCategory.HORS_CATEGORIE, location_id=4
                ),
            ),
            passages=places(3, 1, 2) + places(4, 2, 1),
        )
    )

    assert get_scores(race, 1, MOUNTAINS) == [(2, 6, 0), (1, 6, 0)]


def test_mountains_tie_is_finally_broken_by_the_general_classification() -> None:
    race = build_race(
        build_stage(
            1,
            in_order(1, 2, 3),
            locations=(finish_line(), climb(points=(5, 3, 3))),
            passages=places(CLIMB_ID, 1, 3, 2),
        )
    )

    assert get_order(race, 1, MOUNTAINS) == [1, 2, 3]


def test_order_of_the_input_does_not_matter() -> None:
    stages = [
        build_stage(
            1,
            in_order(3, 1, 2),
            locations=(finish_line(points=(5, 5, 5)), climb(points=(2, 2, 2))),
            passages=places(CLIMB_ID, 2, 1, 3),
        ),
        build_stage(2, in_order(1, 2, 3)),
    ]
    race = build_race(*stages)
    shuffled = build_race(
        *(
            replace(
                stage,
                locations=stage.locations[::-1],
                results=stage.results
                and replace(
                    stage.results,
                    outcomes=stage.results.outcomes[::-1],
                    passages=stage.results.passages[::-1],
                ),
            )
            for stage in reversed(stages)
        ),
        riders=(3, 2, 1),
    )

    assert calculate_standings(shuffled) == calculate_standings(race)


# Movement


def test_first_counted_stage_has_no_movement() -> None:
    race = build_race(build_stage(1, in_order(1, 2, 3)))

    assert [row.movement for row in get_standings(race, 1).rows] == [None, None, None]


def test_movement_skips_stages_that_do_not_count() -> None:
    race = build_race(
        build_stage(
            1, [finished(1, 1, 1000), finished(2, 2, 1010), finished(3, 3, 1020)]
        ),
        build_stage(2, in_order(3, 2, 1), progress=Progress.CANCELLED),
        build_stage(
            3, [finished(3, 1, 1000), finished(2, 2, 1030), finished(1, 3, 1030)]
        ),
    )

    rows = get_standings(race, after_stage=3).rows
    assert [(row.start_number, row.movement) for row in rows] == [
        (3, 2),
        (1, -1),
        (2, -1),
    ]


def test_rider_new_to_a_classification_has_no_movement() -> None:
    race = build_race(
        build_stage(1, in_order(1, 2, 3), locations=(finish_line(points=(5,)),)),
        build_stage(2, in_order(2, 1, 3), locations=(finish_line(points=(9,)),)),
    )

    rows = get_standings(race, 2, POINTS).rows
    assert [(row.start_number, row.movement) for row in rows] == [(2, None), (1, -1)]


# Status


@pytest.mark.parametrize(
    ("first", "second", "expected"),
    [
        (ResultStatus.OFFICIAL, ResultStatus.OFFICIAL, ResultStatus.OFFICIAL),
        (ResultStatus.CORRECTED, ResultStatus.OFFICIAL, ResultStatus.CORRECTED),
        (ResultStatus.CORRECTED, ResultStatus.PROVISIONAL, ResultStatus.PROVISIONAL),
        (ResultStatus.PROVISIONAL, ResultStatus.OFFICIAL, ResultStatus.PROVISIONAL),
    ],
)
def test_standings_have_the_weakest_status_of_their_stages(
    first: ResultStatus, second: ResultStatus, expected: ResultStatus
) -> None:
    race = build_race(
        build_stage(1, in_order(1, 2, 3), status=first),
        build_stage(2, in_order(1, 2, 3), status=second),
    )

    assert get_standings(race, 1).status is first
    assert get_standings(race, 2).status is expected
