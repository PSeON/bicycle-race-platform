"""The race data that calculation and validation work on."""

from dataclasses import dataclass
from datetime import date
from enum import StrEnum

type Seconds = int


class RaceFormat(StrEnum):
    STAGE_RACE = "stage race"
    CLASSIC = "classic"


class Progress(StrEnum):
    UPCOMING = "upcoming"
    IN_PROGRESS = "in progress"
    FINISHED = "finished"
    CANCELLED = "cancelled"


class StageType(StrEnum):
    FLAT = "flat"
    HILLY = "hilly"
    MOUNTAIN = "mountain"
    INDIVIDUAL_TIME_TRIAL = "individual time trial"


class LocationKind(StrEnum):
    FINISH = "finish"
    SPRINT = "sprint"
    CLIMB = "climb"


class ClimbCategory(StrEnum):
    """Listed from the hardest to the easiest, which is also the order for breaking ties."""

    HORS_CATEGORIE = "HC"
    FIRST = "1"
    SECOND = "2"
    THIRD = "3"
    FOURTH = "4"


class ResultStatus(StrEnum):
    PROVISIONAL = "provisional"
    OFFICIAL = "official"
    CORRECTED = "official, corrected"


class Outcome(StrEnum):
    FINISHED = "finished"
    DID_NOT_START = "did not start"
    ABANDONED = "abandoned"
    OUTSIDE_TIME_LIMIT = "outside time limit"
    DISQUALIFIED = "disqualified"


class PenaltyType(StrEnum):
    TIME = "time"
    POINTS = "points"
    MOUNTAINS = "mountains"


@dataclass(frozen=True, slots=True, kw_only=True)
class StartListEntry:
    start_number: int
    date_of_birth: date


@dataclass(frozen=True, slots=True, kw_only=True)
class ScoringLocation:
    id: int
    kind: LocationKind
    climb_category: ClimbCategory | None = None
    points: tuple[int, ...] = ()
    bonuses: tuple[Seconds, ...] = ()


@dataclass(frozen=True, slots=True, kw_only=True)
class StageOutcome:
    """One rider's result on a stage. Only riders who finished have a position and times."""

    start_number: int
    outcome: Outcome
    position: int | None = None
    recorded_time: Seconds | None = None
    awarded_time: Seconds | None = None
    hundredths: int | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class Passage:
    """A rider's place at a sprint or climb."""

    location_id: int
    start_number: int
    place: int


@dataclass(frozen=True, slots=True, kw_only=True)
class Penalty:
    start_number: int
    type: PenaltyType
    amount: int
    reason: str


@dataclass(frozen=True, slots=True, kw_only=True)
class ResultSet:
    status: ResultStatus = ResultStatus.PROVISIONAL
    # Before the finish is recorded, the outcomes contain only withdrawals.
    is_finish_recorded: bool = False
    outcomes: tuple[StageOutcome, ...] = ()
    passages: tuple[Passage, ...] = ()
    penalties: tuple[Penalty, ...] = ()


@dataclass(frozen=True, slots=True, kw_only=True)
class Stage:
    number: int
    type: StageType
    progress: Progress
    locations: tuple[ScoringLocation, ...]
    results: ResultSet | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class RaceData:
    format: RaceFormat
    start_list: tuple[StartListEntry, ...]
    stages: tuple[Stage, ...]
    youth_born_on_or_after: date | None = None
