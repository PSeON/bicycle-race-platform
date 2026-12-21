"""Setting up races: details, stages, start list, publishing and progress."""

from datetime import UTC, date, datetime
from typing import Annotated, Self

from fastapi import APIRouter, Query, status
from pydantic import AwareDatetime, Field, StrictInt, field_validator

from app.data.models import Race, ScoringLocation, Stage
from app.domain.race import (
    ClimbCategory,
    LocationKind,
    Progress,
    RaceFormat,
    ResultStatus,
    StageType,
)
from app.domain.setup import LocationDetails, RaceDetails, StageDetails
from app.routes.dependencies import CurrentOrganiser, CurrentUser, Sessions
from app.routes.messages import (
    Awards,
    CountryCode,
    Id,
    Kilometres,
    Message,
    Name,
    require_value,
)
from app.services.deletion import delete_race
from app.services.progress import (
    cancel_race,
    cancel_stage,
    finish_race,
    finish_stage,
    start_stage,
)
from app.services.race_setup import create_race, publish_race, update_race
from app.services.races import get_race, get_races
from app.services.setup_changes import get_publishing_problems
from app.services.stage_setup import create_stage, delete_stage, update_stage
from app.services.start_lists import RiderEntry, TeamRoster, save_start_list

router = APIRouter(tags=["race setup"])


class RaceInput(Message):
    name: Name
    format: RaceFormat
    start_date: date
    end_date: date
    series_id: Id | None = None
    youth_born_on_or_after: date | None = None


class RaceChanges(Message):
    """Only the details to change. The series and the youth limit can be removed with null."""

    name: Name | None = None
    format: RaceFormat | None = None
    start_date: date | None = None
    end_date: date | None = None
    series_id: Id | None = None
    youth_born_on_or_after: date | None = None

    @field_validator("name", "format", "start_date", "end_date")
    @classmethod
    def check_present[T](cls, value: T | None) -> T:
        return require_value(value)


class LocationInput(Message):
    """A sprint or climb. Existing ones keep their id, so recorded results stay with them."""

    id: Id | None = None
    kind: LocationKind
    name: Name
    km: Kilometres
    climb_category: ClimbCategory | None = None
    points: Awards
    bonuses: Awards = Field(default_factory=list)

    @field_validator("kind")
    @classmethod
    def check_kind(cls, kind: LocationKind) -> LocationKind:
        if kind is LocationKind.FINISH:
            message = "The finish is set with finishPoints and finishBonuses"
            raise ValueError(message)
        return kind

    def to_domain(self) -> LocationDetails:
        return LocationDetails(
            id=self.id,
            kind=self.kind,
            name=self.name,
            km=self.km,
            climb_category=self.climb_category,
            points=tuple(self.points),
            bonuses=tuple(self.bonuses),
        )


class StageInput(Message):
    date: date
    start_time: AwareDatetime
    start_city: Name
    start_country: CountryCode
    finish_city: Name
    finish_country: CountryCode
    distance_km: Annotated[Kilometres, Field(gt=0)]
    type: StageType
    finish_points: Awards
    finish_bonuses: Awards
    locations: Annotated[list[LocationInput], Field(max_length=50)]

    def to_domain(self) -> StageDetails:
        return StageDetails(
            date=self.date,
            start_time=self.start_time.astimezone(UTC),
            start_city=self.start_city,
            start_country=self.start_country,
            finish_city=self.finish_city,
            finish_country=self.finish_country,
            distance_km=self.distance_km,
            type=self.type,
            finish_points=tuple(self.finish_points),
            finish_bonuses=tuple(self.finish_bonuses),
            locations=tuple(location.to_domain() for location in self.locations),
        )


class RiderEntryInput(Message):
    rider_id: Id
    start_number: Annotated[StrictInt, Field(ge=1, le=9999)]


class TeamRosterInput(Message):
    team_id: Id
    riders: Annotated[list[RiderEntryInput], Field(max_length=50)]


class StartListInput(Message):
    teams: Annotated[list[TeamRosterInput], Field(max_length=100)]


class UserReference(Message):
    id: int
    name: str


class RaceSummary(Message):
    slug: str
    name: str
    format: RaceFormat
    start_date: date
    end_date: date
    is_published: bool
    progress: Progress
    # Missing for a race that only the administrator sees.
    owner: UserReference | None


class SeriesReference(Message):
    id: int
    name: str


class LocationOutput(Message):
    id: int
    kind: LocationKind
    name: str
    km: Kilometres
    climb_category: ClimbCategory | None
    points: list[int]
    bonuses: list[int]


class StageOutput(Message):
    id: int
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
    finish_points: list[int]
    finish_bonuses: list[int]
    # Sprints and climbs, in the order riders reach them.
    locations: list[LocationOutput]

    @classmethod
    def from_stage(cls, stage: Stage) -> Self:
        def is_finish(location: ScoringLocation) -> bool:
            return location.kind is LocationKind.FINISH

        finish = next(filter(is_finish, stage.locations))
        return cls(
            id=stage.id,
            number=stage.number,
            date=stage.date,
            start_time=stage.start_time,
            start_city=stage.start_city,
            start_country=stage.start_country,
            finish_city=stage.finish_city,
            finish_country=stage.finish_country,
            distance_km=stage.distance_km,
            type=stage.type,
            progress=stage.progress,
            result_status=stage.results.status if stage.results else None,
            finish_points=finish.points,
            finish_bonuses=finish.bonuses,
            locations=[
                LocationOutput.model_validate(location)
                for location in stage.locations
                if not is_finish(location)
            ],
        )


class RiderEntryOutput(Message):
    rider_id: int
    name: str
    start_number: int


class TeamRosterOutput(Message):
    team_id: int
    name: str
    code: str
    riders: list[RiderEntryOutput]


class RaceOutput(RaceSummary):
    youth_born_on_or_after: date | None
    version: int
    series: SeriesReference | None
    # Those who may record its results.
    commissaires: list[UserReference]
    # What is missing before the race can be published.
    publishing_problems: list[str]
    stages: list[StageOutput]
    teams: list[TeamRosterOutput]

    @classmethod
    def from_race(cls, race: Race) -> Self:
        summary = RaceSummary.model_validate(race)
        return cls(
            **dict(summary),
            youth_born_on_or_after=race.youth_born_on_or_after,
            version=race.version,
            series=SeriesReference.model_validate(race.series) if race.series else None,
            commissaires=[
                UserReference.model_validate(user) for user in race.commissaires
            ],
            publishing_problems=(
                [] if race.is_published else get_publishing_problems(race)
            ),
            stages=[StageOutput.from_stage(stage) for stage in race.stages],
            teams=[
                TeamRosterOutput(
                    team_id=entry.team_id,
                    name=entry.team.name,
                    code=entry.team.code,
                    riders=[
                        RiderEntryOutput(
                            rider_id=rider.rider_id,
                            name=rider.rider.name,
                            start_number=rider.start_number,
                        )
                        for rider in entry.riders
                    ],
                )
                for entry in sorted(race.team_entries, key=lambda entry: entry.id)
            ],
        )


@router.get("/races")
def list_races(user: CurrentUser, sessions: Sessions) -> list[RaceSummary]:
    with sessions() as session:
        return [
            RaceSummary.model_validate(race) for race in get_races(session, user=user)
        ]


@router.post("/races", status_code=status.HTTP_201_CREATED)
def post_race(
    body: RaceInput, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = create_race(
            session, details=RaceDetails(**dict(body)), by=user, now=datetime.now(UTC)
        )
        return RaceOutput.from_race(race)


@router.get("/races/{slug}")
def get_race_for_editing(
    slug: str, user: CurrentUser, sessions: Sessions
) -> RaceOutput:
    with sessions() as session:
        return RaceOutput.from_race(get_race(session, slug, user=user))


@router.patch("/races/{slug}")
def patch_race(
    slug: str, body: RaceChanges, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = update_race(
            session,
            slug=slug,
            changes=body.model_dump(exclude_unset=True),
            by=user,
            now=datetime.now(UTC),
        )
        return RaceOutput.from_race(race)


@router.put("/races/{slug}/start-list")
def put_start_list(
    slug: str, body: StartListInput, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    teams = [
        TeamRoster(
            team_id=team.team_id,
            riders=tuple(RiderEntry(**dict(rider)) for rider in team.riders),
        )
        for team in body.teams
    ]
    with sessions.begin() as session:
        race = save_start_list(
            session, slug=slug, teams=teams, by=user, now=datetime.now(UTC)
        )
        return RaceOutput.from_race(race)


class RaceDeletionOutput(Message):
    # The teams and riders that were deleted with the race.
    deleted_competitors: list[str]


@router.delete("/races/{slug}")
def remove_race(
    slug: str,
    user: CurrentOrganiser,
    sessions: Sessions,
    with_competitors: Annotated[bool, Query(alias="withCompetitors")] = False,
) -> RaceDeletionOutput:
    """Delete a race with everything in it, optionally with its teams and riders who are in no
    other race. Its change log stays."""
    with sessions.begin() as session:
        deleted = delete_race(
            session,
            slug=slug,
            with_competitors=with_competitors,
            by=user,
            now=datetime.now(UTC),
        )
        return RaceDeletionOutput(deleted_competitors=deleted)


# Stages


@router.post("/races/{slug}/stages", status_code=status.HTTP_201_CREATED)
def post_stage(
    slug: str, body: StageInput, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = create_stage(
            session,
            slug=slug,
            details=body.to_domain(),
            by=user,
            now=datetime.now(UTC),
        )
        return RaceOutput.from_race(race)


@router.put("/stages/{stage_id}")
def put_stage(
    stage_id: int, body: StageInput, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = update_stage(
            session,
            stage_id=stage_id,
            details=body.to_domain(),
            by=user,
            now=datetime.now(UTC),
        )
        return RaceOutput.from_race(race)


@router.delete("/stages/{stage_id}")
def remove_stage(
    stage_id: int, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = delete_stage(session, stage_id=stage_id, by=user, now=datetime.now(UTC))
        return RaceOutput.from_race(race)


# Publishing and progress


@router.post("/races/{slug}/publish")
def post_publication(
    slug: str, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = publish_race(session, slug=slug, by=user, now=datetime.now(UTC))
        return RaceOutput.from_race(race)


@router.post("/races/{slug}/finish")
def post_race_finish(
    slug: str, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = finish_race(session, slug=slug, by=user, now=datetime.now(UTC))
        return RaceOutput.from_race(race)


@router.post("/races/{slug}/cancel")
def post_race_cancellation(
    slug: str, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = cancel_race(session, slug=slug, by=user, now=datetime.now(UTC))
        return RaceOutput.from_race(race)


@router.post("/races/{slug}/stages/{stage_number}/start")
def post_stage_start(
    slug: str, stage_number: int, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = start_stage(
            session,
            slug=slug,
            stage_number=stage_number,
            by=user,
            now=datetime.now(UTC),
        )
        return RaceOutput.from_race(race)


@router.post("/races/{slug}/stages/{stage_number}/finish")
def post_stage_finish(
    slug: str, stage_number: int, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = finish_stage(
            session,
            slug=slug,
            stage_number=stage_number,
            by=user,
            now=datetime.now(UTC),
        )
        return RaceOutput.from_race(race)


@router.post("/races/{slug}/stages/{stage_number}/cancel")
def post_stage_cancellation(
    slug: str, stage_number: int, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = cancel_stage(
            session,
            slug=slug,
            stage_number=stage_number,
            by=user,
            now=datetime.now(UTC),
        )
        return RaceOutput.from_race(race)
