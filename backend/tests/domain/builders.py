"""Short ways to build race data for tests."""

from collections.abc import Iterable, Mapping
from datetime import date

from app.domain.race import (
    ClimbCategory,
    LocationKind,
    Outcome,
    Passage,
    Penalty,
    PenaltyType,
    Progress,
    RaceData,
    RaceFormat,
    ResultSet,
    ResultStatus,
    ScoringLocation,
    Stage,
    StageOutcome,
    StageType,
    StartListEntry,
)
from app.domain.standings import ClassificationKind, Standings, calculate_standings

FINISH_ID = 1
SPRINT_ID = 2
CLIMB_ID = 3


def finished(
    start_number: int, position: int, time: int = 1000, hundredths: int | None = None
) -> StageOutcome:
    return StageOutcome(
        start_number=start_number,
        outcome=Outcome.FINISHED,
        position=position,
        recorded_time=time,
        awarded_time=time,
        hundredths=hundredths,
    )


def left(start_number: int, outcome: Outcome = Outcome.ABANDONED) -> StageOutcome:
    return StageOutcome(start_number=start_number, outcome=outcome)


def in_order(*start_numbers: int) -> tuple[StageOutcome, ...]:
    """Return a finish in which everyone gets the same time."""
    return tuple(
        finished(number, position)
        for position, number in enumerate(start_numbers, start=1)
    )


def places(location_id: int, *start_numbers: int) -> tuple[Passage, ...]:
    return tuple(
        Passage(location_id=location_id, start_number=number, place=place)
        for place, number in enumerate(start_numbers, start=1)
    )


def penalty(
    start_number: int, amount: int, kind: PenaltyType = PenaltyType.TIME
) -> Penalty:
    return Penalty(
        start_number=start_number, type=kind, amount=amount, reason="Example"
    )


def finish_line(
    points: tuple[int, ...] = (), bonuses: tuple[int, ...] = ()
) -> ScoringLocation:
    return ScoringLocation(
        id=FINISH_ID, kind=LocationKind.FINISH, points=points, bonuses=bonuses
    )


def sprint(
    points: tuple[int, ...] = (), bonuses: tuple[int, ...] = ()
) -> ScoringLocation:
    return ScoringLocation(
        id=SPRINT_ID, kind=LocationKind.SPRINT, points=points, bonuses=bonuses
    )


def climb(
    points: tuple[int, ...],
    category: ClimbCategory = ClimbCategory.FIRST,
    location_id: int = CLIMB_ID,
) -> ScoringLocation:
    return ScoringLocation(
        id=location_id, kind=LocationKind.CLIMB, climb_category=category, points=points
    )


def build_stage(
    number: int,
    outcomes: Iterable[StageOutcome] = (),
    *,
    locations: tuple[ScoringLocation, ...] = (finish_line(),),
    passages: tuple[Passage, ...] = (),
    penalties: tuple[Penalty, ...] = (),
    status: ResultStatus = ResultStatus.OFFICIAL,
    progress: Progress = Progress.FINISHED,
    stage_type: StageType = StageType.FLAT,
    is_finish_recorded: bool = True,
) -> Stage:
    return Stage(
        number=number,
        type=stage_type,
        progress=progress,
        locations=locations,
        results=ResultSet(
            status=status,
            is_finish_recorded=is_finish_recorded,
            outcomes=tuple(outcomes),
            passages=passages,
            penalties=penalties,
        ),
    )


def build_race(
    *stages: Stage,
    riders: Iterable[int] = (1, 2, 3),
    born: Mapping[int, date] | None = None,
    youth_born_on_or_after: date | None = None,
    race_format: RaceFormat = RaceFormat.STAGE_RACE,
) -> RaceData:
    birth_dates = born or {}
    return RaceData(
        format=race_format,
        start_list=tuple(
            StartListEntry(
                start_number=number,
                date_of_birth=birth_dates.get(number, date(1995, 1, 1)),
            )
            for number in riders
        ),
        stages=stages,
        youth_born_on_or_after=youth_born_on_or_after,
    )


def get_standings(
    race: RaceData,
    after_stage: int,
    kind: ClassificationKind = ClassificationKind.GENERAL,
) -> Standings:
    return next(
        standings
        for standings in calculate_standings(race)
        if standings.kind is kind and standings.after_stage == after_stage
    )


def get_order(
    race: RaceData,
    after_stage: int,
    kind: ClassificationKind = ClassificationKind.GENERAL,
) -> list[int]:
    return [row.start_number for row in get_standings(race, after_stage, kind).rows]
