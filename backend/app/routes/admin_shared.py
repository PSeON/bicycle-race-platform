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
from app.services.deletion import Effect, delete_rider, delete_team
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


class TeamListItem(TeamOutput):
    # On its start list in its latest race.
    rider_count: int
    # Deleting it then makes it anonymous instead.
    is_in_published_race: bool
    # False if it is also in a race of another organiser.
    can_change: bool


class RiderInput(Message):
    name: Name
    nationality: CountryCode
    date_of_birth: date


class RiderOutput(RiderInput):
    id: int
    slug: str


class RiderListItem(RiderOutput):
    # In their latest race.
    team_name: str | None
    # Deleting them then makes them anonymous instead.
    is_in_published_race: bool
    can_change: bool


class DeletionOutput(Message):
    effect: Effect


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


class SeriesListItem(SeriesOutput):
    race_count: int
    can_change: bool


class ScoringDefaults(Message):
    """Usual points and bonuses, for filling in new stages."""

    finish_points: dict[StageType, list[int]]
    finish_bonuses: list[int]
    sprint_points: list[int]
    sprint_bonuses: list[int]
    climb_points: dict[ClimbCategory, list[int]]


@router.get("/teams", tags=["teams and riders"])
def list_teams(user: CurrentOrganiser, sessions: Sessions) -> list[TeamListItem]:
    """Return all teams, except anonymous ones."""
    with sessions() as session:
        return [
            TeamListItem(
                **TeamOutput.model_validate(item.team).model_dump(),
                rider_count=item.rider_count,
                is_in_published_race=item.is_in_published_race,
                can_change=item.can_change,
            )
            for item in get_teams(session, user=user)
        ]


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


@router.delete("/teams/{team_id}", tags=["teams and riders"])
def remove_team(
    team_id: int, user: CurrentOrganiser, sessions: Sessions
) -> DeletionOutput:
    """Delete a team, or make it anonymous if it is in a published race (PRV-6)."""
    with sessions.begin() as session:
        effect = delete_team(session, team_id=team_id, by=user, now=datetime.now(UTC))
        return DeletionOutput(effect=effect)


@router.get("/riders", tags=["teams and riders"])
def list_riders(user: CurrentOrganiser, sessions: Sessions) -> list[RiderListItem]:
    """Return all riders, except anonymous ones."""
    with sessions() as session:
        return [
            RiderListItem(
                **RiderOutput.model_validate(item.rider).model_dump(),
                team_name=item.team_name,
                is_in_published_race=item.is_in_published_race,
                can_change=item.can_change,
            )
            for item in get_riders(session, user=user)
        ]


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


@router.delete("/riders/{rider_id}", tags=["teams and riders"])
def remove_rider(
    rider_id: int, user: CurrentOrganiser, sessions: Sessions
) -> DeletionOutput:
    """Delete a rider, or make them anonymous if they are in a published race (PRV-6)."""
    with sessions.begin() as session:
        effect = delete_rider(
            session, rider_id=rider_id, by=user, now=datetime.now(UTC)
        )
        return DeletionOutput(effect=effect)


@router.get("/series", tags=["series"])
def list_series(user: CurrentOrganiser, sessions: Sessions) -> list[SeriesListItem]:
    with sessions() as session:
        return [
            SeriesListItem(
                **SeriesOutput.model_validate(item.series).model_dump(),
                race_count=item.race_count,
                can_change=item.can_change,
            )
            for item in get_all_series(session, user=user)
        ]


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
