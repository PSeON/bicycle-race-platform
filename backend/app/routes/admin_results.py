"""Recording, confirming and correcting results."""

from datetime import UTC, datetime
from typing import Annotated, Self

from fastapi import APIRouter
from pydantic import Field, StrictInt

from app.domain.race import (
    Outcome,
    Penalty,
    PenaltyType,
    ResultStatus,
    StageOutcome,
)
from app.routes.dependencies import CurrentCommissaire, CurrentUser, Sessions
from app.routes.messages import Message, Text
from app.services.results import (
    RecordedResults,
    confirm_results,
    get_results,
    save_finish,
    save_passages,
    save_penalties,
    save_withdrawals,
)

# Far above any real value, but small enough for the database.
_Number = Annotated[StrictInt, Field(ge=-1_000_000, le=1_000_000)]
_MAX_ENTRIES = 1000

router = APIRouter(
    prefix="/races/{slug}/stages/{stage_number}/results", tags=["results"]
)


class OutcomeMessage(Message):
    start_number: _Number
    outcome: Outcome
    position: _Number | None = None
    recorded_time: _Number | None = None
    awarded_time: _Number | None = None
    hundredths: _Number | None = None

    def to_domain(self) -> StageOutcome:
        return StageOutcome(**dict(self))


class PenaltyMessage(Message):
    start_number: _Number
    type: PenaltyType
    amount: _Number
    reason: Text

    def to_domain(self) -> Penalty:
        return Penalty(**dict(self))


class VersionInput(Message):
    """The version the user was looking at, to notice changes by someone else (INT-4)."""

    version: Annotated[StrictInt, Field(ge=0)]


class OutcomesInput(VersionInput):
    outcomes: Annotated[list[OutcomeMessage], Field(max_length=_MAX_ENTRIES)]


class PassagesInput(VersionInput):
    """The riders at a sprint or climb, in order."""

    start_numbers: Annotated[list[_Number], Field(max_length=_MAX_ENTRIES)]


class PenaltiesInput(VersionInput):
    penalties: Annotated[list[PenaltyMessage], Field(max_length=_MAX_ENTRIES)]


class PassagesOutput(Message):
    location_id: int
    start_numbers: list[int]


class ResultsOutput(Message):
    version: int
    status: ResultStatus | None
    last_changed_at: datetime | None
    is_finish_recorded: bool
    riders_in_race: list[int]
    outcomes: list[OutcomeMessage]
    passages: list[PassagesOutput]
    penalties: list[PenaltyMessage]
    # The race simulation is still recording this stage.
    is_simulation_running: bool

    @classmethod
    def from_recorded(cls, recorded: RecordedResults) -> Self:
        results = recorded.results
        orders: dict[int, list[int]] = {}
        for passage in results.passages:
            orders.setdefault(passage.location_id, []).append(passage.start_number)
        return cls(
            version=recorded.version,
            status=results.status if recorded.version else None,
            last_changed_at=recorded.last_changed_at,
            is_finish_recorded=results.is_finish_recorded,
            riders_in_race=list(recorded.riders_in_race),
            outcomes=[OutcomeMessage.model_validate(o) for o in results.outcomes],
            passages=[
                PassagesOutput(location_id=location_id, start_numbers=numbers)
                for location_id, numbers in orders.items()
            ],
            penalties=[PenaltyMessage.model_validate(p) for p in results.penalties],
            is_simulation_running=recorded.is_simulation_running,
        )


@router.get("")
def get_stage_results(
    slug: str, stage_number: int, user: CurrentUser, sessions: Sessions
) -> ResultsOutput:
    with sessions() as session:
        return ResultsOutput.from_recorded(
            get_results(session, slug=slug, stage_number=stage_number, user=user)
        )


@router.put("/withdrawals")
def put_withdrawals(
    slug: str,
    stage_number: int,
    body: OutcomesInput,
    user: CurrentCommissaire,
    sessions: Sessions,
) -> ResultsOutput:
    with sessions.begin() as session:
        recorded = save_withdrawals(
            session,
            slug=slug,
            stage_number=stage_number,
            version=body.version,
            withdrawals=[outcome.to_domain() for outcome in body.outcomes],
            by=user,
            now=datetime.now(UTC),
        )
    return ResultsOutput.from_recorded(recorded)


@router.put("/finish")
def put_finish(
    slug: str,
    stage_number: int,
    body: OutcomesInput,
    user: CurrentCommissaire,
    sessions: Sessions,
) -> ResultsOutput:
    with sessions.begin() as session:
        recorded = save_finish(
            session,
            slug=slug,
            stage_number=stage_number,
            version=body.version,
            outcomes=[outcome.to_domain() for outcome in body.outcomes],
            by=user,
            now=datetime.now(UTC),
        )
    return ResultsOutput.from_recorded(recorded)


@router.put("/location-{location_id}")
def put_passages(
    slug: str,
    stage_number: int,
    location_id: int,
    body: PassagesInput,
    user: CurrentCommissaire,
    sessions: Sessions,
) -> ResultsOutput:
    with sessions.begin() as session:
        recorded = save_passages(
            session,
            slug=slug,
            stage_number=stage_number,
            location_id=location_id,
            version=body.version,
            start_numbers=body.start_numbers,
            by=user,
            now=datetime.now(UTC),
        )
    return ResultsOutput.from_recorded(recorded)


@router.put("/penalties")
def put_penalties(
    slug: str,
    stage_number: int,
    body: PenaltiesInput,
    user: CurrentCommissaire,
    sessions: Sessions,
) -> ResultsOutput:
    with sessions.begin() as session:
        recorded = save_penalties(
            session,
            slug=slug,
            stage_number=stage_number,
            version=body.version,
            penalties=[penalty.to_domain() for penalty in body.penalties],
            by=user,
            now=datetime.now(UTC),
        )
    return ResultsOutput.from_recorded(recorded)


@router.post("/confirm")
def post_confirmation(
    slug: str,
    stage_number: int,
    body: VersionInput,
    user: CurrentCommissaire,
    sessions: Sessions,
) -> ResultsOutput:
    with sessions.begin() as session:
        recorded = confirm_results(
            session,
            slug=slug,
            stage_number=stage_number,
            version=body.version,
            by=user,
            now=datetime.now(UTC),
        )
    return ResultsOutput.from_recorded(recorded)
