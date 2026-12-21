"""What the public sees. Dates of birth have no field here, only the age (PRV-1)."""

from datetime import date, datetime

from app.domain.race import (
    ClimbCategory,
    LocationKind,
    Outcome,
    PenaltyType,
    Progress,
    RaceFormat,
    ResultStatus,
    StageType,
)
from app.domain.standings import ClassificationKind
from app.routes.messages import Kilometres, Message


class RaceLink(Message):
    slug: str
    name: str
    start_date: date
    end_date: date
    progress: Progress


class RaceLeader(Message):
    """The leader after a stage, or the winner of a finished race."""

    name: str
    after_stage: int
    status: ResultStatus


class RaceListItem(RaceLink):
    format: RaceFormat
    # Missing until a finish is recorded.
    leader: RaceLeader | None
    # Of its stages, in the order the race visits them.
    countries: list[str]


class TeamLink(Message):
    slug: str
    name: str
    code: str


class RiderLink(Message):
    slug: str
    name: str
    nationality: str
    start_number: int
    team: TeamLink


class RaceHeader(Message):
    """What every page of a race shows, and the version it was built from."""

    version: int
    slug: str
    name: str
    format: RaceFormat
    progress: Progress
    classifications: list[ClassificationKind]


class StageSummary(Message):
    number: int
    date: date
    start_time: datetime
    start_city: str
    start_country: str
    finish_city: str
    finish_country: str
    distance_km: Kilometres
    type: StageType
    progress: Progress
    # Missing until something is recorded.
    result_status: ResultStatus | None


class FinishRow(Message):
    position: int
    rider: RiderLink
    time: int
    # Behind the winner.
    gap: int
    # Only in individual time trials.
    hundredths: int | None


class StandingsRowOutput(Message):
    rank: int
    rider: RiderLink
    # Seconds or points.
    score: int
    gap: int
    # Places gained since the previous stage. Missing if the rider was not ranked there.
    movement: int | None


class StandingsPreview(Message):
    kind: ClassificationKind
    after_stage: int
    status: ResultStatus
    rows: list[StandingsRowOutput]


class ResultPreview(Message):
    stage_number: int
    status: ResultStatus
    rows: list[FinishRow]


class PublicSeries(Message):
    name: str
    description: str | None
    other_races: list[RaceLink]


class TeamSummary(TeamLink):
    country: str
    rider_count: int


class RaceAnswer(Message):
    race: RaceHeader
    start_date: date
    end_date: date
    countries: list[str]
    series: PublicSeries | None
    stages: list[StageSummary]
    # The stage in progress, or else the last one that took place.
    current_stage: int | None
    latest_result: ResultPreview | None
    standings: list[StandingsPreview]
    teams: list[TeamSummary]


class LocationRow(Message):
    place: int
    rider: RiderLink
    points: int
    bonus: int


class LocationResult(Message):
    kind: LocationKind
    name: str
    km: Kilometres
    climb_category: ClimbCategory | None
    points: list[int]
    bonuses: list[int]
    rows: list[LocationRow]


class Withdrawal(Message):
    rider: RiderLink
    outcome: Outcome


class PenaltyRow(Message):
    rider: RiderLink
    type: PenaltyType
    amount: int
    reason: str


class StageAnswer(Message):
    race: RaceHeader
    stage: StageSummary
    stage_count: int
    last_changed_at: datetime | None
    finish_points: list[int]
    finish_bonuses: list[int]
    finish: list[FinishRow]
    withdrawals: list[Withdrawal]
    # Sprints and climbs, in the order riders reach them.
    locations: list[LocationResult]
    penalties: list[PenaltyRow]


class StandingsAnswer(Message):
    race: RaceHeader
    kind: ClassificationKind
    after_stage: int
    # Missing if the stage has no standings, for example because it was cancelled.
    status: ResultStatus | None
    last_changed_at: datetime | None
    # Every stage whose standings can be shown.
    stages_with_standings: list[int]
    rows: list[StandingsRowOutput]


class Departure(Message):
    stage_number: int
    outcome: Outcome


class RiderStanding(Message):
    kind: ClassificationKind
    rank: int
    score: int
    gap: int
    movement: int | None


class RiderStageResult(Message):
    stage: StageSummary
    outcome: Outcome
    position: int | None
    time: int | None
    gap: int | None


class RiderPenalty(Message):
    stage_number: int
    type: PenaltyType
    amount: int
    reason: str


class RiderAnswer(Message):
    race: RaceHeader
    rider: RiderLink
    # On the first day of the race. Missing for a rider whose details were deleted.
    age: int | None
    departure: Departure | None
    standings_after_stage: int | None
    standings_status: ResultStatus | None
    standings: list[RiderStanding]
    stages: list[RiderStageResult]
    penalties: list[RiderPenalty]


class TeamRider(Message):
    rider: RiderLink
    # Missing for a rider whose details were deleted.
    age: int | None
    departure: Departure | None
    standings: list[RiderStanding]


class TeamAnswer(Message):
    race: RaceHeader
    team: TeamLink
    country: str
    standings_after_stage: int | None
    standings_status: ResultStatus | None
    riders: list[TeamRider]


class VersionAnswer(Message):
    version: int
