"""Invents believable results from the strengths of riders."""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from random import Random

from app.domain.race import Outcome, StageOutcome, StageType


@dataclass(frozen=True, slots=True, kw_only=True)
class Strengths:
    """What a rider is good at, on a scale from 0 to 100."""

    start_number: int
    sprint: float
    climb: float
    time_trial: float
    attack: float


@dataclass(frozen=True, slots=True, kw_only=True)
class _Course:
    """How a type of stage plays out."""

    # How much each strength counts: sprint, climb, time trial, attack.
    weights: tuple[float, float, float, float]
    # How much luck and form change a rider's usual level.
    luck: float
    # Kilometres per hour of the winner.
    speed: float
    # Riders this close to the best still finish in the front group.
    margin: float
    # Hundredths of a second lost for each point below the margin, on 100 km.
    loss: float


_COURSES = {
    StageType.FLAT: _Course(
        weights=(0.9, 0, 0, 0.1), luck=6, speed=44.6, margin=78, loss=900
    ),
    StageType.HILLY: _Course(
        weights=(0.15, 0.35, 0, 0.5), luck=7, speed=41.2, margin=14, loss=450
    ),
    StageType.MOUNTAIN: _Course(
        weights=(0, 1, 0, 0), luck=4, speed=36.4, margin=1, loss=1200
    ),
    StageType.INDIVIDUAL_TIME_TRIAL: _Course(
        weights=(0, 0.2, 0.8, 0), luck=3, speed=50.3, margin=0, loss=1400
    ),
}
# In order of the roles in a team: sprint, climb, time trial, attack.
_ROLE_LEVELS = (
    (52, 90, 84, 78),
    (36, 87, 62, 74),
    (92, 38, 52, 60),
    (50, 60, 91, 58),
    (64, 72, 60, 88),
    (48, 64, 64, 62),
    (56, 52, 62, 58),
)
ROLE_COUNT = len(_ROLE_LEVELS)


def invent_strengths(rng: Random, *, start_number: int, role: int) -> Strengths:
    sprint, climb, time_trial, attack = (
        level + rng.uniform(-6, 6) for level in _ROLE_LEVELS[role]
    )
    return Strengths(
        start_number=start_number,
        sprint=sprint,
        climb=climb,
        time_trial=time_trial,
        attack=attack,
    )


def ride_stage(
    rng: Random, stage_type: StageType, *, tenths: int, riders: Iterable[Strengths]
) -> list[StageOutcome]:
    """Return a finish in order, with the same time for riders who arrive together."""
    course = _COURSES[stage_type]
    levels = sorted(
        ((_get_level(rng, course, rider), rider.start_number) for rider in riders),
        reverse=True,
    )
    best = levels[0][0]
    winning_time = round(tenths / 10 / course.speed * 360_000)
    is_time_trial = stage_type is StageType.INDIVIDUAL_TIME_TRIAL

    outcomes: list[StageOutcome] = []
    arrival = awarded = previous = winning_time
    for position, (level, start_number) in enumerate(levels, start=1):
        lost = max(0, best - level - course.margin) * course.loss * tenths / 1000
        # Riders arrive one after another, even within a group.
        arrival = max(winning_time + round(lost), arrival + rng.randint(5, 35))
        # A gap of more than a second splits a group.
        if is_time_trial or arrival // 100 - previous // 100 > 1:
            awarded = arrival
        previous = arrival
        outcomes.append(
            StageOutcome(
                start_number=start_number,
                outcome=Outcome.FINISHED,
                position=position,
                recorded_time=arrival // 100,
                awarded_time=awarded // 100,
                hundredths=arrival % 100 if is_time_trial else None,
            )
        )
    return outcomes


def race_to_sprint(rng: Random, riders: Iterable[Strengths], count: int) -> list[int]:
    """Return the first riders at an intermediate sprint."""
    return _choose_first(rng, [(r.sprint, r.start_number) for r in riders], count)


def race_to_summit(rng: Random, riders: Iterable[Strengths], count: int) -> list[int]:
    """Return the first riders on a climb."""
    return _choose_first(rng, [(r.climb, r.start_number) for r in riders], count)


def disqualify(
    outcomes: Sequence[StageOutcome], start_number: int
) -> list[StageOutcome]:
    """Take a rider out of a finish. Those behind move up one position."""
    remaining = [o for o in outcomes if o.start_number != start_number]
    finishers = [o for o in remaining if o.position is not None]
    others = [o for o in remaining if o.position is None]
    return [
        *(
            StageOutcome(
                start_number=o.start_number,
                outcome=o.outcome,
                position=position,
                recorded_time=o.recorded_time,
                awarded_time=o.awarded_time,
                hundredths=o.hundredths,
            )
            for position, o in enumerate(finishers, start=1)
        ),
        *others,
        StageOutcome(start_number=start_number, outcome=Outcome.DISQUALIFIED),
    ]


def _get_level(rng: Random, course: _Course, rider: Strengths) -> float:
    strengths = (rider.sprint, rider.climb, rider.time_trial, rider.attack)
    level = sum(
        weight * strength
        for weight, strength in zip(course.weights, strengths, strict=True)
    )
    return level + rng.gauss(0, course.luck)


def _choose_first(
    rng: Random, levels: list[tuple[float, int]], count: int
) -> list[int]:
    ranked = sorted(
        ((level + rng.gauss(0, 10), number) for level, number in levels), reverse=True
    )
    return [number for _, number in ranked[:count]]
