"""The public, read-only part of the API. It ignores sessions, so everyone gets the same answer."""

from collections.abc import Generator, Iterable
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.data.database import open_snapshot
from app.data.models import (
    Race,
    ResultSet,
    Rider,
    ScoringLocation,
    Stage,
    StageOutcome,
)
from app.domain.race import LocationKind, Outcome
from app.domain.standings import ClassificationKind
from app.routes.dependencies import Sessions
from app.routes.public_messages import (
    Departure,
    FinishRow,
    LocationResult,
    LocationRow,
    PenaltyRow,
    PublicSeries,
    RaceAnswer,
    RaceHeader,
    RaceLeader,
    RaceLink,
    RaceListItem,
    ResultPreview,
    RiderAnswer,
    RiderLink,
    RiderPenalty,
    RiderStageResult,
    RiderStanding,
    StageAnswer,
    StageSummary,
    StandingsAnswer,
    StandingsPreview,
    StandingsRowOutput,
    TeamAnswer,
    TeamLink,
    TeamRider,
    TeamSummary,
    VersionAnswer,
    Withdrawal,
)
from app.services import public_races
from app.services.public_races import LatestStandings, calculate_age


def open_public_session(sessions: Sessions, response: Response) -> Generator[Session]:
    # Browsers may keep the answer, but have to ask whether it is still current.
    response.headers["Cache-Control"] = "no-cache"
    with open_snapshot(sessions) as session:
        yield session


PublicSession = Annotated[Session, Depends(open_public_session)]

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/races")
def get_races(session: PublicSession) -> list[RaceListItem]:
    return [
        RaceListItem(
            slug=listed.race.slug,
            name=listed.race.name,
            format=listed.race.format,
            start_date=listed.race.start_date,
            end_date=listed.race.end_date,
            progress=listed.race.progress,
            countries=_get_countries(listed.race),
            leader=RaceLeader(
                name=listed.leader.entry.rider.name,
                after_stage=listed.leader.stage.number,
                status=listed.leader.status,
            )
            if listed.leader
            else None,
        )
        for listed in public_races.list_races(session)
    ]


@router.get("/races/{slug}")
def get_race(slug: str, session: PublicSession) -> RaceAnswer:
    page = public_races.get_race_page(session, slug)
    race, latest = page.race, page.latest_standings
    riders = _link_riders(race)
    return RaceAnswer(
        race=_build_header(race),
        start_date=race.start_date,
        end_date=race.end_date,
        countries=_get_countries(race),
        series=_build_series(race),
        stages=[_summarise_stage(stage) for stage in race.stages],
        current_stage=page.current_stage.number if page.current_stage else None,
        latest_result=ResultPreview(
            stage_number=page.latest_result.stage.number,
            status=page.latest_result.results.status,
            rows=_build_finish(page.latest_result.first, riders),
        )
        if page.latest_result
        else None,
        standings=[
            StandingsPreview(
                kind=standings.kind,
                after_stage=latest.stage.number,
                status=standings.status,
                rows=_build_standings(
                    standings.rows[: public_races.PREVIEW_ROWS], riders.values()
                ),
            )
            for standings in latest.standings
        ]
        if latest
        else [],
        teams=[
            TeamSummary(
                slug=entry.team.slug,
                name=entry.team.name,
                code=entry.team.code,
                country=entry.team.country,
                rider_count=len(entry.riders),
            )
            for entry in sorted(race.team_entries, key=lambda entry: entry.team.name)
        ],
    )


@router.get("/races/{slug}/version")
def get_version(slug: str, session: PublicSession) -> VersionAnswer:
    """Return a number that rises with every change. Open pages ask for it often."""
    return VersionAnswer(version=public_races.get_public_version(session, slug))


@router.get("/races/{slug}/stages/{stage_number}")
def get_stage(slug: str, stage_number: int, session: PublicSession) -> StageAnswer:
    page = public_races.get_stage_page(session, slug, stage_number)
    stage, results = page.stage, page.results
    riders = _link_riders(page.race)
    outcomes = results.outcomes if results else []
    finish = next(
        location for location in stage.locations if location.kind is LocationKind.FINISH
    )
    return StageAnswer(
        race=_build_header(page.race),
        stage=_summarise_stage(stage),
        stage_count=len(page.race.stages),
        last_changed_at=results.last_changed_at if results else None,
        finish_points=finish.points,
        finish_bonuses=finish.bonuses,
        finish=_build_finish(outcomes, riders),
        withdrawals=[
            Withdrawal(
                rider=riders[outcome.start_list_entry_id], outcome=outcome.outcome
            )
            for outcome in outcomes
            if outcome.outcome is not Outcome.FINISHED
        ],
        locations=[
            _build_location(location, results, riders)
            for location in stage.locations
            if location is not finish
        ],
        penalties=[
            PenaltyRow(
                rider=riders[penalty.start_list_entry_id],
                type=penalty.type,
                amount=penalty.amount,
                reason=penalty.reason,
            )
            for penalty in (results.penalties if results else [])
        ],
    )


@router.get("/races/{slug}/stages/{stage_number}/standings/{kind}")
def get_standings(
    slug: str, stage_number: int, kind: ClassificationKind, session: PublicSession
) -> StandingsAnswer:
    page = public_races.get_standings_page(session, slug, stage_number, kind)
    standings = page.standings
    return StandingsAnswer(
        race=_build_header(page.race),
        kind=kind,
        after_stage=stage_number,
        status=standings.status if standings else None,
        last_changed_at=page.last_changed_at,
        stages_with_standings=page.stages_with_standings,
        rows=_build_standings(standings.rows, _link_riders(page.race).values())
        if standings
        else [],
    )


@router.get("/races/{slug}/riders/{rider_slug}")
def get_rider(slug: str, rider_slug: str, session: PublicSession) -> RiderAnswer:
    page = public_races.get_rider_page(session, slug, rider_slug)
    race, entry, latest = page.race, page.entry, page.latest_standings
    return RiderAnswer(
        race=_build_header(race),
        rider=_link_riders(race)[entry.id],
        age=_get_age(entry.rider, race),
        departure=_build_departure(page.departure),
        standings_after_stage=latest.stage.number if latest else None,
        standings_status=latest.standings[0].status if latest else None,
        standings=_find_rider_standings(latest, entry.start_number),
        stages=[
            RiderStageResult(
                stage=_summarise_stage(stage),
                outcome=outcome.outcome,
                position=outcome.position,
                time=outcome.awarded_time,
                gap=_get_gap(outcome, winner),
            )
            for stage, outcome, winner in page.outcomes
        ],
        penalties=[
            RiderPenalty(
                stage_number=stage_number,
                type=penalty.type,
                amount=penalty.amount,
                reason=penalty.reason,
            )
            for stage_number, penalty in page.penalties
        ],
    )


@router.get("/races/{slug}/teams/{team_slug}")
def get_team(slug: str, team_slug: str, session: PublicSession) -> TeamAnswer:
    page = public_races.get_team_page(session, slug, team_slug)
    race, entry, latest = page.race, page.entry, page.latest_standings
    riders = _link_riders(race)
    return TeamAnswer(
        race=_build_header(race),
        team=TeamLink(slug=entry.team.slug, name=entry.team.name, code=entry.team.code),
        country=entry.team.country,
        standings_after_stage=latest.stage.number if latest else None,
        standings_status=latest.standings[0].status if latest else None,
        riders=[
            TeamRider(
                rider=riders[rider.id],
                age=_get_age(rider.rider, race),
                departure=_build_departure(page.departures.get(rider.id)),
                standings=_find_rider_standings(latest, rider.start_number),
            )
            for rider in entry.riders
        ],
    )


def _get_age(rider: Rider, race: Race) -> int | None:
    """Return the age on the first day. Anonymous riders have only a stand-in birthday."""
    if rider.is_anonymous:
        return None
    return calculate_age(rider.date_of_birth, race.start_date)


def _build_header(race: Race) -> RaceHeader:
    return RaceHeader(
        version=race.version,
        slug=race.slug,
        name=race.name,
        format=race.format,
        progress=race.progress,
        classifications=public_races.get_classification_kinds(race),
    )


def _get_countries(race: Race) -> list[str]:
    """Return each country once, in the order the race visits them."""
    visited = (
        country
        for stage in race.stages
        for country in (stage.start_country, stage.finish_country)
    )
    return list(dict.fromkeys(visited))


def _build_series(race: Race) -> PublicSeries | None:
    if race.series is None:
        return None
    others = sorted(race.series.races, key=lambda other: other.start_date)
    return PublicSeries(
        name=race.series.name,
        description=race.series.description,
        other_races=[
            RaceLink.model_validate(other) for other in others if other.id != race.id
        ],
    )


def _summarise_stage(stage: Stage) -> StageSummary:
    return StageSummary(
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
    )


def _link_riders(race: Race) -> dict[int, RiderLink]:
    """Return every rider of the race by start list entry."""
    return {
        rider.id: RiderLink(
            slug=rider.rider.slug,
            name=rider.rider.name,
            nationality=rider.rider.nationality,
            start_number=rider.start_number,
            team=TeamLink(
                slug=entry.team.slug, name=entry.team.name, code=entry.team.code
            ),
        )
        for entry in race.team_entries
        for rider in entry.riders
    }


def _get_gap(outcome: StageOutcome, winner: StageOutcome | None) -> int | None:
    if outcome.awarded_time is None or winner is None or winner.awarded_time is None:
        return None
    return outcome.awarded_time - winner.awarded_time


def _build_finish(
    outcomes: Iterable[StageOutcome], riders: dict[int, RiderLink]
) -> list[FinishRow]:
    finishers = sorted(
        (
            (outcome.position, outcome.awarded_time, outcome)
            for outcome in outcomes
            if outcome.position is not None and outcome.awarded_time is not None
        ),
        key=lambda finisher: finisher[0],
    )
    return [
        FinishRow(
            position=position,
            rider=riders[outcome.start_list_entry_id],
            time=time,
            gap=time - finishers[0][1],
            hundredths=outcome.hundredths,
        )
        for position, time, outcome in finishers
    ]


def _build_location(
    location: ScoringLocation,
    results: ResultSet | None,
    riders: dict[int, RiderLink],
) -> LocationResult:
    def get_award(awards: list[int], place: int) -> int:
        return awards[place - 1] if place <= len(awards) else 0

    passages = sorted(
        (
            passage
            for passage in (results.passages if results else [])
            if passage.location_id == location.id
        ),
        key=lambda passage: passage.place,
    )
    return LocationResult(
        kind=location.kind,
        name=location.name,
        km=location.km,
        climb_category=location.climb_category,
        points=location.points,
        bonuses=location.bonuses,
        rows=[
            LocationRow(
                place=passage.place,
                rider=riders[passage.start_list_entry_id],
                points=get_award(location.points, passage.place),
                bonus=get_award(location.bonuses, passage.place),
            )
            for passage in passages
        ],
    )


def _build_standings(
    rows: Iterable[dict[str, Any]], riders: Iterable[RiderLink]
) -> list[StandingsRowOutput]:
    by_number = {rider.start_number: rider for rider in riders}
    return [
        StandingsRowOutput(
            rank=row["rank"],
            rider=by_number[row["start_number"]],
            score=row["score"],
            gap=row["gap"],
            movement=row["movement"],
        )
        for row in rows
    ]


def _find_rider_standings(
    latest: LatestStandings | None, start_number: int
) -> list[RiderStanding]:
    """Return a rider's place in each classification that ranks them."""
    return [
        RiderStanding(
            kind=standings.kind,
            rank=row["rank"],
            score=row["score"],
            gap=row["gap"],
            movement=row["movement"],
        )
        for standings in (latest.standings if latest else [])
        for row in standings.rows
        if row["start_number"] == start_number
    ]


def _build_departure(departure: tuple[int, Outcome] | None) -> Departure | None:
    if departure is None:
        return None
    stage_number, outcome = departure
    return Departure(stage_number=stage_number, outcome=outcome)
