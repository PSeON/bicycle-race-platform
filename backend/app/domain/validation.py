"""Finds mistakes in results before they are saved (INT-3)."""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from itertools import pairwise

from app.domain.race import (
    Outcome,
    Passage,
    Penalty,
    Progress,
    RaceData,
    Stage,
    StageOutcome,
    StageType,
)
from app.domain.riders import find_departures, find_riders_in_race

_WITHDRAWALS = (Outcome.DID_NOT_START, Outcome.ABANDONED)


@dataclass(frozen=True, slots=True, kw_only=True)
class Problem:
    """A mistake in one field of one entry, or in the whole list if both are missing."""

    message: str
    index: int | None = None
    field: str | None = None


def find_finish_problems(
    race: RaceData, stage_number: int, outcomes: Sequence[StageOutcome]
) -> list[Problem]:
    """Check a complete finish: every rider still in the race needs exactly one outcome."""
    stage = _get_stage(race, stage_number)
    departures = find_departures(race, stage_number)
    problems = [
        *_find_unrecorded_stages(race, stage_number),
        *_find_rider_problems(race, departures, [o.start_number for o in outcomes]),
        *_find_duplicates(
            [o.start_number for o in outcomes], [o.position for o in outcomes]
        ),
        *_find_order_problems("position", [o.position for o in outcomes]),
        *_find_non_starters_with_a_place(outcomes, _get_passages(stage)),
    ]
    for index, outcome in enumerate(outcomes):
        if outcome.outcome is Outcome.FINISHED:
            problems += _find_time_problems(index, outcome, stage.type)
        else:
            problems += _find_unexpected_values(index, outcome)

    problems += _find_times_out_of_order(outcomes, stage.type)

    in_race = find_riders_in_race(race, stage_number)
    missing = sorted(in_race - {outcome.start_number for outcome in outcomes})
    if missing:
        numbers = ", ".join(str(number) for number in missing)
        problems.append(
            Problem(message=f"These numbers have no outcome yet: {numbers}.")
        )
    return problems


def find_withdrawal_problems(
    race: RaceData, stage_number: int, withdrawals: Sequence[StageOutcome]
) -> list[Problem]:
    """Check non-starters and abandons, which can be saved before the finish."""
    numbers = [withdrawal.start_number for withdrawal in withdrawals]
    problems = [
        *_find_rider_problems(race, find_departures(race, stage_number), numbers),
        *_find_duplicates(numbers),
        *_find_non_starters_with_a_place(
            withdrawals, _get_passages(_get_stage(race, stage_number))
        ),
    ]
    for index, withdrawal in enumerate(withdrawals):
        if withdrawal.outcome not in _WITHDRAWALS:
            problems.append(
                Problem(
                    index=index,
                    field="outcome",
                    message=f'"{withdrawal.outcome}" can be recorded only with the finish.',
                )
            )
        problems += _find_unexpected_values(index, withdrawal)
    return problems


def find_passage_problems(
    race: RaceData, stage_number: int, passages: Sequence[Passage]
) -> list[Problem]:
    """Check the order at one sprint or climb. It can list only the first riders."""
    results = _get_stage(race, stage_number).results
    non_starters = {
        outcome.start_number
        for outcome in (results.outcomes if results else ())
        if outcome.outcome is Outcome.DID_NOT_START
    }
    numbers = [passage.start_number for passage in passages]
    places = [passage.place for passage in passages]
    return [
        *_find_rider_problems(race, find_departures(race, stage_number), numbers),
        *_find_duplicates(numbers, places),
        *_find_order_problems("place", places),
        *(
            Problem(
                index=index,
                field="start_number",
                message=f"Number {number} did not start this stage.",
            )
            for index, number in enumerate(numbers)
            if number in non_starters
        ),
    ]


def find_penalty_problems(
    race: RaceData, stage_number: int, penalties: Sequence[Penalty]
) -> list[Problem]:
    """Check all penalties of a stage. A rider can have several."""
    problems = _find_rider_problems(
        race,
        find_departures(race, stage_number),
        [penalty.start_number for penalty in penalties],
    )
    for index, penalty in enumerate(penalties):
        if penalty.amount <= 0:
            problems.append(
                Problem(
                    index=index,
                    field="amount",
                    message="The amount must be above zero.",
                )
            )
        if not penalty.reason.strip():
            problems.append(
                Problem(index=index, field="reason", message="Enter a reason.")
            )
    return problems


def _get_stage(race: RaceData, stage_number: int) -> Stage:
    return next(stage for stage in race.stages if stage.number == stage_number)


def _get_passages(stage: Stage) -> tuple[Passage, ...]:
    return stage.results.passages if stage.results else ()


def _find_unrecorded_stages(race: RaceData, stage_number: int) -> list[Problem]:
    """Require earlier finishes, without which the standings would look complete but be wrong."""
    unrecorded = sorted(
        stage.number
        for stage in race.stages
        if stage.number < stage_number
        and stage.progress is not Progress.CANCELLED
        and not (stage.results and stage.results.is_finish_recorded)
    )
    return [
        Problem(
            message=f"Record the finish of stage {number} first, or have it cancelled."
        )
        for number in unrecorded
    ]


def _find_rider_problems(
    race: RaceData, departures: dict[int, int], numbers: Iterable[int]
) -> list[Problem]:
    start_list = {entry.start_number for entry in race.start_list}
    problems: list[Problem] = []
    for index, number in enumerate(numbers):
        if number not in start_list:
            message = f"Number {number} is not on the start list."
        elif number in departures:
            message = f"Number {number} left the race on stage {departures[number]}."
        else:
            continue
        problems.append(Problem(index=index, field="start_number", message=message))
    return problems


def _find_duplicates(
    numbers: Sequence[int], positions: Sequence[int | None] = ()
) -> list[Problem]:
    first_seen: dict[int, int] = {}
    problems: list[Problem] = []
    for index, number in enumerate(numbers):
        if number not in first_seen:
            first_seen[number] = index
            continue
        position = positions[first_seen[number]] if positions else None
        where = f"used in position {position}" if position is not None else "listed"
        problems.append(
            Problem(
                index=index,
                field="start_number",
                message=f"Number {number} is already {where}.",
            )
        )
    return problems


def _find_order_problems(field: str, places: Sequence[int | None]) -> list[Problem]:
    """Check that places run from 1 without gaps or repetition."""
    seen: set[int] = set()
    problems: list[Problem] = []
    for index, place in enumerate(places):
        if place is None:
            continue
        if place < 1:
            message = f"The {field} must be 1 or more."
            problems.append(Problem(index=index, field=field, message=message))
        elif place in seen:
            message = f"{field.capitalize()} {place} is used more than once."
            problems.append(Problem(index=index, field=field, message=message))
        seen.add(place)

    highest = max(seen, default=0)
    first_gap = next((place for place in range(1, highest) if place not in seen), None)
    if first_gap is not None:
        problems.append(
            Problem(message=f"{field.capitalize()} {first_gap} is missing.")
        )
    return problems


def _find_time_problems(
    index: int, outcome: StageOutcome, stage_type: StageType
) -> list[Problem]:
    problems: list[Problem] = []
    if outcome.position is None:
        problems.append(
            Problem(index=index, field="position", message="Enter a position.")
        )
    if outcome.awarded_time is None:
        problems.append(
            Problem(index=index, field="awarded_time", message="Enter a time.")
        )
    for field, time in (
        ("recorded_time", outcome.recorded_time),
        ("awarded_time", outcome.awarded_time),
    ):
        if time is not None and time <= 0:
            problems.append(
                Problem(
                    index=index, field=field, message="The time must be above zero."
                )
            )
    if outcome.hundredths is not None:
        if stage_type is not StageType.INDIVIDUAL_TIME_TRIAL:
            message = "Hundredths are recorded only in individual time trials."
            problems.append(Problem(index=index, field="hundredths", message=message))
        elif not 0 <= outcome.hundredths <= 99:
            message = "Hundredths must be between 0 and 99."
            problems.append(Problem(index=index, field="hundredths", message=message))
    return problems


def _find_times_out_of_order(
    outcomes: Sequence[StageOutcome], stage_type: StageType
) -> list[Problem]:
    """Compare times with the order of the finish.

    In a time trial the times decide the order. On other stages a rider can get a better time than
    those ahead, after an incident near the finish (2.6.027), but never a better one than the winner.
    """
    is_time_trial = stage_type is StageType.INDIVIDUAL_TIME_TRIAL
    in_order = sorted(
        (outcome.position, index)
        for index, outcome in enumerate(outcomes)
        if outcome.position is not None and outcome.awarded_time is not None
    )
    problems: list[Problem] = []
    for (_, ahead), (_, index) in pairwise(in_order):
        if not is_time_trial:
            ahead = in_order[0][1]
        if _is_faster(outcomes[index], outcomes[ahead]):
            who = "rider ahead" if is_time_trial else "winner"
            problems.append(
                Problem(
                    index=index,
                    field="awarded_time",
                    message=f"This time is before the time of the {who}.",
                )
            )
    return problems


def _is_faster(outcome: StageOutcome, other: StageOutcome) -> bool:
    if outcome.awarded_time is None or other.awarded_time is None:
        return False
    if outcome.awarded_time != other.awarded_time:
        return outcome.awarded_time < other.awarded_time
    if outcome.hundredths is None or other.hundredths is None:
        return False
    return outcome.hundredths < other.hundredths


def _find_unexpected_values(index: int, outcome: StageOutcome) -> list[Problem]:
    values = {
        "position": outcome.position,
        "recorded_time": outcome.recorded_time,
        "awarded_time": outcome.awarded_time,
        "hundredths": outcome.hundredths,
    }
    return [
        Problem(
            index=index,
            field=field,
            message="Only riders who finished have a position or time.",
        )
        for field, value in values.items()
        if value is not None
    ]


def _find_non_starters_with_a_place(
    outcomes: Sequence[StageOutcome], passages: Iterable[Passage]
) -> list[Problem]:
    with_a_place = {passage.start_number for passage in passages}
    return [
        Problem(
            index=index,
            field="outcome",
            message=(
                f"Number {outcome.start_number} has a place at a sprint or climb, "
                "so they started this stage."
            ),
        )
        for index, outcome in enumerate(outcomes)
        if outcome.outcome is Outcome.DID_NOT_START
        and outcome.start_number in with_a_place
    ]
