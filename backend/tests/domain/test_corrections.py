from dataclasses import replace

from app.domain.corrections import complete_later_finishes, replace_results
from app.domain.race import Outcome, Progress, RaceData, ResultSet, ResultStatus
from tests.domain.builders import build_race, build_stage, in_order, left


def get_results(race: RaceData, stage_number: int) -> ResultSet:
    results = race.stages[stage_number - 1].results
    assert results is not None
    return results


def test_returning_rider_skips_cancelled_and_unrecorded_stages() -> None:
    race = build_race(
        build_stage(1, in_order(1, 2, 3)),
        build_stage(2, in_order(1, 2), progress=Progress.CANCELLED),
        build_stage(3, is_finish_recorded=False),
        build_stage(4, in_order(1, 2)),
        build_stage(5, in_order(1, 2)),
    )

    completed = complete_later_finishes(race, 1)

    for unchanged in (1, 2, 3, 5):
        assert get_results(completed, unchanged) == get_results(race, unchanged)
    assert get_results(completed, 4).outcomes[-1] == left(3, Outcome.DID_NOT_START)
    assert get_results(completed, 4).status is ResultStatus.CORRECTED


def test_complete_finishes_stay_the_same() -> None:
    race = build_race(
        build_stage(1, [*in_order(1, 2), left(3)]), build_stage(2, in_order(1, 2))
    )

    assert complete_later_finishes(race, 1) == race


def test_only_official_results_become_corrected() -> None:
    expected = {
        ResultStatus.PROVISIONAL: ResultStatus.PROVISIONAL,
        ResultStatus.OFFICIAL: ResultStatus.CORRECTED,
        ResultStatus.CORRECTED: ResultStatus.CORRECTED,
    }
    for status, new_status in expected.items():
        race = build_race(build_stage(1, in_order(1, 2, 3), status=status))
        changed = replace(get_results(race, 1), outcomes=in_order(3, 2, 1))

        assert get_results(replace_results(race, 1, changed), 1).status is new_status
