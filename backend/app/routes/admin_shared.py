"""Teams, riders and race series, which several races can share."""

from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import APIRouter, status
from pydantic import StringConstraints, field_validator

from app.domain import scoring_defaults
from app.domain.race import ClimbCategory, StageType
from app.routes.dependencies import CurrentOrganiser, Sessions
from app.routes.messages import CountryCode, Message, Name, Text, require_value
from app.services.competitors import (
    RiderDetails,
    TeamDetails,
    create_rider,
    create_team,
    get_riders,
    get_teams,
    update_rider,
    update_team,
)
from app.services.series import (
    SeriesDetails,
    create_series,
    delete_series,
    get_all_series,
    update_series,
)

router = APIRouter()


class TeamInput(Message):
    name: Name
    code: Annotated[str, StringConstraints(pattern=r"^[A-Z0-9]{2,4}$")]
    country: CountryCode


class TeamOutput(TeamInput):
    id: int
    slug: str


class RiderInput(Message):
    name: Name
    nationality: CountryCode
    date_of_birth: date


class RiderOutput(RiderInput):
    id: int
    slug: str


class SeriesInput(Message):
    name: Name
    description: Text | None = None


class SeriesChanges(Message):
    """Only the details to change. The description can be removed with null."""

    name: Name | None = None
    description: Text | None = None

    @field_validator("name")
    @classmethod
    def check_name(cls, name: str | None) -> str:
        return require_value(name)


class SeriesOutput(SeriesInput):
    id: int


class ScoringDefaults(Message):
    """Usual points and bonuses, for filling in new stages."""

    finish_points: dict[StageType, list[int]]
    finish_bonuses: list[int]
    sprint_points: list[int]
    sprint_bonuses: list[int]
    climb_points: dict[ClimbCategory, list[int]]


@router.get("/teams", tags=["teams and riders"])
def list_teams(_user: CurrentOrganiser, sessions: Sessions) -> list[TeamOutput]:
    with sessions() as session:
        return [TeamOutput.model_validate(team) for team in get_teams(session)]


@router.post("/teams", status_code=status.HTTP_201_CREATED, tags=["teams and riders"])
def post_team(
    body: TeamInput, user: CurrentOrganiser, sessions: Sessions
) -> TeamOutput:
    with sessions.begin() as session:
        team = create_team(
            session, details=TeamDetails(**dict(body)), by=user, now=datetime.now(UTC)
        )
        return TeamOutput.model_validate(team)


@router.put("/teams/{team_id}", tags=["teams and riders"])
def put_team(
    team_id: int, body: TeamInput, user: CurrentOrganiser, sessions: Sessions
) -> TeamOutput:
    with sessions.begin() as session:
        team = update_team(
            session,
            team_id=team_id,
            details=TeamDetails(**dict(body)),
            by=user,
            now=datetime.now(UTC),
        )
        return TeamOutput.model_validate(team)


@router.get("/riders", tags=["teams and riders"])
def list_riders(_user: CurrentOrganiser, sessions: Sessions) -> list[RiderOutput]:
    with sessions() as session:
        return [RiderOutput.model_validate(rider) for rider in get_riders(session)]


@router.post("/riders", status_code=status.HTTP_201_CREATED, tags=["teams and riders"])
def post_rider(
    body: RiderInput, user: CurrentOrganiser, sessions: Sessions
) -> RiderOutput:
    with sessions.begin() as session:
        rider = create_rider(
            session, details=RiderDetails(**dict(body)), by=user, now=datetime.now(UTC)
        )
        return RiderOutput.model_validate(rider)


@router.put("/riders/{rider_id}", tags=["teams and riders"])
def put_rider(
    rider_id: int, body: RiderInput, user: CurrentOrganiser, sessions: Sessions
) -> RiderOutput:
    with sessions.begin() as session:
        rider = update_rider(
            session,
            rider_id=rider_id,
            details=RiderDetails(**dict(body)),
            by=user,
            now=datetime.now(UTC),
        )
        return RiderOutput.model_validate(rider)


@router.get("/series", tags=["series"])
def list_series(_user: CurrentOrganiser, sessions: Sessions) -> list[SeriesOutput]:
    with sessions() as session:
        return [SeriesOutput.model_validate(one) for one in get_all_series(session)]


@router.post("/series", status_code=status.HTTP_201_CREATED, tags=["series"])
def post_series(
    body: SeriesInput, user: CurrentOrganiser, sessions: Sessions
) -> SeriesOutput:
    with sessions.begin() as session:
        series = create_series(
            session, details=SeriesDetails(**dict(body)), by=user, now=datetime.now(UTC)
        )
        return SeriesOutput.model_validate(series)


@router.patch("/series/{series_id}", tags=["series"])
def patch_series(
    series_id: int, body: SeriesChanges, user: CurrentOrganiser, sessions: Sessions
) -> SeriesOutput:
    with sessions.begin() as session:
        series = update_series(
            session,
            series_id=series_id,
            changes=body.model_dump(exclude_unset=True),
            by=user,
            now=datetime.now(UTC),
        )
        return SeriesOutput.model_validate(series)


@router.delete(
    "/series/{series_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["series"]
)
def remove_series(series_id: int, user: CurrentOrganiser, sessions: Sessions) -> None:
    with sessions.begin() as session:
        delete_series(session, series_id=series_id, by=user, now=datetime.now(UTC))


@router.get("/scoring-defaults", tags=["race setup"])
def get_scoring_defaults(_user: CurrentOrganiser) -> ScoringDefaults:
    return ScoringDefaults(
        finish_points={
            kind: list(points)
            for kind, points in scoring_defaults.FINISH_POINTS.items()
        },
        finish_bonuses=list(scoring_defaults.FINISH_BONUSES),
        sprint_points=list(scoring_defaults.SPRINT_POINTS),
        sprint_bonuses=list(scoring_defaults.SPRINT_BONUSES),
        climb_points={
            category: list(points)
            for category, points in scoring_defaults.CLIMB_POINTS.items()
        },
    )
