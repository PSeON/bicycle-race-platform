"""Finds what public pages show. Everything here can be seen by anyone."""

from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy.orm import Session, joinedload

from app.data.models import (
    Penalty,
    Race,
    ResultSet,
    Stage,
    StageOutcome,
    Standings,
    StartListEntry,
    TeamEntry,
)
from app.data.public_races import (
    find_published_race,
    find_published_races,
    find_published_version,
    get_departures,
    get_entry,
    get_first_finishers,
    get_full_results,
    get_rider_outcomes,
    get_rider_penalties,
    get_stages_with_standings,
    get_standings,
)
from app.data.races import get_start_list
from app.domain.race import Outcome, Progress, RaceFormat, ResultStatus
from app.domain.standings import ClassificationKind
from app.services.errors import NotFound
from app.services.races import get_stage

_STARTED = (Progress.IN_PROGRESS, Progress.FINISHED)
_KIND_ORDER = list(ClassificationKind)
PREVIEW_ROWS = 3

# The stage on which a rider left the race, and why.
type Departure = tuple[int, Outcome]


@dataclass(frozen=True, slots=True, kw_only=True)
class LatestResult:
    """The first finishers of the latest stage that has a finish."""

    stage: Stage
    results: ResultSet
    first: list[StageOutcome]


@dataclass(frozen=True, slots=True, kw_only=True)
class LatestStandings:
    """Every classification after the last stage that counts."""

    stage: Stage
    standings: list[Standings]


@dataclass(frozen=True, slots=True, kw_only=True)
class RaceLeader:
    """Who leads a race after a stage. Once the race is finished, its winner."""

    entry: StartListEntry
    stage: Stage
    status: ResultStatus


@dataclass(frozen=True, slots=True, kw_only=True)
class ListedRace:
    race: Race
    leader: RaceLeader | None


@dataclass(frozen=True, slots=True, kw_only=True)
class RacePage:
    race: Race
    current_stage: Stage | None
    latest_result: LatestResult | None
    latest_standings: LatestStandings | None


@dataclass(frozen=True, slots=True, kw_only=True)
class StagePage:
    race: Race
    stage: Stage
    results: ResultSet | None


@dataclass(frozen=True, slots=True, kw_only=True)
class StandingsPage:
    race: Race
    stage: Stage
    # Missing if the stage has none, for example because it was cancelled.
    standings: Standings | None
    stages_with_standings: list[int]
    last_changed_at: datetime | None


@dataclass(frozen=True, slots=True, kw_only=True)
class RiderPage:
    race: Race
    entry: StartListEntry
    departure: Departure | None
    latest_standings: LatestStandings | None
    # Each with the outcome of the winner, for the gap.
    outcomes: list[tuple[Stage, StageOutcome, StageOutcome | None]]
    penalties: list[tuple[int, Penalty]]


@dataclass(frozen=True, slots=True, kw_only=True)
class TeamPage:
    race: Race
    entry: TeamEntry
    # By start list entry.
    departures: dict[int, Departure]
    latest_standings: LatestStandings | None


def list_races(session: Session) -> list[ListedRace]:
    """Return current races first, then upcoming ones, then those that are over."""
    races = find_published_races(session)
    current = [race for race in races if race.progress is Progress.IN_PROGRESS]
    upcoming = [race for race in races if race.progress is Progress.UPCOMING]
    over = [race for race in races if race not in current and race not in upcoming]
    # The next one first, and the latest result first.
    return [
        ListedRace(race=race, leader=_find_leader(session, race))
        for race in (*current, *upcoming, *reversed(over))
    ]


def get_race_page(session: Session, slug: str) -> RacePage:
    race = _get_race(session, slug)
    return RacePage(
        race=race,
        current_stage=_get_current_stage(race),
        latest_result=_get_latest_result(session, race),
        latest_standings=_get_latest_standings(session, race),
    )


def get_stage_page(session: Session, slug: str, stage_number: int) -> StagePage:
    race = _get_race(session, slug)
    stage = get_stage(race, stage_number)
    return StagePage(
        race=race, stage=stage, results=get_full_results(session, stage.id)
    )


def get_standings_page(
    session: Session, slug: str, stage_number: int, kind: ClassificationKind
) -> StandingsPage:
    race = _get_race(session, slug)
    stage = get_stage(race, stage_number)
    if kind not in get_classification_kinds(race):
        message = "This race does not have this classification."
        raise NotFound(message)
    standings = next(
        (one for one in get_standings(session, stage.id) if one.kind is kind), None
    )
    return StandingsPage(
        race=race,
        stage=stage,
        standings=standings,
        stages_with_standings=get_stages_with_standings(session, race.id),
        last_changed_at=_get_last_change(race, stage) if standings else None,
    )


def get_rider_page(session: Session, slug: str, rider_slug: str) -> RiderPage:
    race = _get_race(session, slug)
    entry = _get_rider_entry(race, rider_slug)
    outcomes = get_rider_outcomes(session, entry.id)
    return RiderPage(
        race=race,
        entry=entry,
        departure=get_departures(session, [entry]).get(entry.id),
        latest_standings=_get_latest_standings(session, race),
        outcomes=[
            (stage, *outcomes[stage.id])
            for stage in race.stages
            if stage.id in outcomes
        ],
        penalties=get_rider_penalties(session, entry.id),
    )


def get_team_page(session: Session, slug: str, team_slug: str) -> TeamPage:
    race = _get_race(session, slug)
    entry = _get_team_entry(race, team_slug)
    return TeamPage(
        race=race,
        entry=entry,
        departures=get_departures(session, entry.riders),
        latest_standings=_get_latest_standings(session, race),
    )


def get_public_version(session: Session, slug: str) -> int:
    version = find_published_version(session, slug)
    if version is None:
        raise _missing_race()
    return version


def get_classification_kinds(race: Race) -> list[ClassificationKind]:
    """Return the classifications of a race. A classic has none."""
    if race.format is RaceFormat.CLASSIC:
        return []
    return [
        kind
        for kind in _KIND_ORDER
        if kind is not ClassificationKind.YOUTH or race.youth_born_on_or_after
    ]


def calculate_age(born: date, on: date) -> int:
    has_had_birthday = (on.month, on.day) >= (born.month, born.day)
    return on.year - born.year - (not has_had_birthday)


def _get_race(session: Session, slug: str) -> Race:
    """Return a published race. A draft looks the same as a missing race (SEC-2)."""
    race = find_published_race(session, slug)
    if race is None:
        raise _missing_race()
    return race


def _get_current_stage(race: Race) -> Stage | None:
    """Return the stage in progress, or else the last one that took place."""
    started = [stage for stage in race.stages if stage.progress in _STARTED]
    return started[-1] if started else None


def _get_latest_result(session: Session, race: Race) -> LatestResult | None:
    for stage in reversed(race.stages):
        results = stage.results
        if results and results.is_finish_recorded and not _is_cancelled(stage):
            first = get_first_finishers(session, results.id, PREVIEW_ROWS)
            return LatestResult(stage=stage, results=results, first=first)
    return None


def _get_latest_standings(session: Session, race: Race) -> LatestStandings | None:
    numbers = get_stages_with_standings(session, race.id)
    if not numbers:
        return None
    stage = get_stage(race, numbers[-1])
    standings = get_standings(session, stage.id)
    return LatestStandings(
        stage=stage,
        standings=sorted(standings, key=lambda one: _KIND_ORDER.index(one.kind)),
    )


def _find_leader(session: Session, race: Race) -> RaceLeader | None:
    if race.progress not in _STARTED:
        return None
    if race.format is RaceFormat.CLASSIC:
        result = _get_latest_result(session, race)
        if result is None or not result.first:
            return None
        entry = session.get_one(
            StartListEntry,
            result.first[0].start_list_entry_id,
            options=[joinedload(StartListEntry.rider)],
        )
        return RaceLeader(entry=entry, stage=result.stage, status=result.results.status)

    latest = _get_latest_standings(session, race)
    general = next(
        (
            standings
            for standings in (latest.standings if latest else ())
            if standings.kind is ClassificationKind.GENERAL and standings.rows
        ),
        None,
    )
    if latest is None or general is None:
        return None
    entry = get_entry(session, race.id, general.rows[0]["start_number"])
    return RaceLeader(entry=entry, stage=latest.stage, status=general.status)


def _get_last_change(race: Race, until: Stage) -> datetime | None:
    """Return when the results behind the standings after a stage last changed."""
    changes = [
        stage.results.last_changed_at
        for stage in race.stages
        if stage.number <= until.number
        and stage.results
        and stage.results.is_finish_recorded
        and not _is_cancelled(stage)
    ]
    return max(changes, default=None)


def _get_rider_entry(race: Race, rider_slug: str) -> StartListEntry:
    for entry in get_start_list(race):
        if entry.rider.slug == rider_slug:
            return entry
    message = "This rider is not in the race."
    raise NotFound(message)


def _get_team_entry(race: Race, team_slug: str) -> TeamEntry:
    for entry in race.team_entries:
        if entry.team.slug == team_slug:
            return entry
    message = "This team is not in the race."
    raise NotFound(message)


def _is_cancelled(stage: Stage) -> bool:
    return stage.progress is Progress.CANCELLED


def _missing_race() -> NotFound:
    return NotFound("This race does not exist.")
