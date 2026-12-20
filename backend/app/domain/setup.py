"""Rules for setting up a race, checked before anything is saved."""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
from itertools import pairwise

from app.domain.race import (
    ClimbCategory,
    LocationKind,
    RaceFormat,
    Seconds,
    StageType,
)

MAX_SPRINTS_WITH_BONUSES = 3
# The place of a mistake, such as ("locations", 1, "km"), and its message.
type FieldProblem = tuple[tuple[str | int, ...], str]


@dataclass(frozen=True, slots=True, kw_only=True)
class RaceDetails:
    name: str
    format: RaceFormat
    start_date: date
    end_date: date
    series_id: int | None = None
    youth_born_on_or_after: date | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class LocationDetails:
    """A sprint or climb. New ones have no id yet."""

    kind: LocationKind
    name: str
    km: Decimal
    points: tuple[int, ...]
    climb_category: ClimbCategory | None = None
    bonuses: tuple[Seconds, ...] = ()
    id: int | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class StageDetails:
    date: date
    start_time: datetime
    start_city: str
    start_country: str
    finish_city: str
    finish_country: str
    distance_km: Decimal
    type: StageType
    finish_points: tuple[int, ...]
    finish_bonuses: tuple[Seconds, ...]
    locations: tuple[LocationDetails, ...] = ()


def find_race_problems(
    details: RaceDetails, stage_dates: Sequence[date]
) -> list[FieldProblem]:
    problems: list[FieldProblem] = []
    if details.end_date < details.start_date:
        problems.append((("end_date",), "The race cannot end before it starts."))
    elif stage_dates:
        if min(stage_dates) < details.start_date:
            problems.append((("start_date",), "A stage takes place before this date."))
        if max(stage_dates) > details.end_date:
            problems.append((("end_date",), "A stage takes place after this date."))
    if details.format is RaceFormat.CLASSIC and len(stage_dates) > 1:
        problems.append((("format",), "A classic has only one stage."))
    return problems


def find_stage_problems(
    details: StageDetails, *, race_start: date, race_end: date
) -> list[FieldProblem]:
    problems: list[FieldProblem] = []
    if not race_start <= details.date <= race_end:
        problems.append((("date",), "The race does not take place on this date."))
    # The day at the race can differ from the day in UTC, but never by more than one.
    if abs(details.start_time.date() - details.date) > timedelta(days=1):
        problems.append((("start_time",), "The start time is on a different date."))

    problems += _find_award_problems(("finish_points",), details.finish_points)
    problems += _find_award_problems(("finish_bonuses",), details.finish_bonuses)
    if details.finish_bonuses and details.type is StageType.INDIVIDUAL_TIME_TRIAL:
        message = "Individual time trials have no bonuses."
        problems.append((("finish_bonuses",), message))

    sprints_with_bonuses = 0
    for index, location in enumerate(details.locations):
        place = ("locations", index)
        problems += _find_award_problems((*place, "points"), location.points)
        problems += _find_award_problems((*place, "bonuses"), location.bonuses)
        if location.km > details.distance_km:
            message = "This is after the finish."
            problems.append(((*place, "km"), message))

        is_climb = location.kind is LocationKind.CLIMB
        if is_climb and location.climb_category is None:
            problems.append(((*place, "climb_category"), "Choose a category."))
        if not is_climb and location.climb_category is not None:
            problems.append(
                ((*place, "climb_category"), "Only climbs have a category.")
            )

        if not location.bonuses:
            continue
        sprints_with_bonuses += 1
        if is_climb:
            message = "Climbs award no bonuses."
        elif not details.finish_bonuses:
            message = "Sprints can award bonuses only if the finish does."
        elif sprints_with_bonuses > MAX_SPRINTS_WITH_BONUSES:
            message = f"At most {MAX_SPRINTS_WITH_BONUSES} sprints can award bonuses."
        else:
            continue
        problems.append(((*place, "bonuses"), message))
    return problems


def find_publishing_problems(
    race_format: RaceFormat, *, stage_count: int, teams: Iterable[tuple[str, int]]
) -> list[str]:
    """List what a race still needs before the public can see it.

    Each team is given as its name and number of riders.
    """
    problems: list[str] = []
    teams = list(teams)
    if stage_count == 0:
        problems.append("Add at least one stage.")
    elif race_format is RaceFormat.CLASSIC and stage_count > 1:
        problems.append("A classic has only one stage.")
    if not teams:
        problems.append("Add teams and riders to the start list.")
    problems += [
        f"Add riders to {name}, or remove this team."
        for name, rider_count in teams
        if rider_count == 0
    ]
    return problems


def _find_award_problems(
    place: tuple[str | int, ...], amounts: Sequence[int]
) -> list[FieldProblem]:
    if any(amount <= 0 for amount in amounts):
        return [(place, "Every value must be above zero.")]
    if any(later > earlier for earlier, later in pairwise(amounts)):
        return [(place, "A lower place cannot earn more than a higher one.")]
    return []
