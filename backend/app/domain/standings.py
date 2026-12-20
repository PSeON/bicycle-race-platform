"""Calculates every classification of a race from its recorded results."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from enum import StrEnum

from app.domain.race import (
    ClimbCategory,
    LocationKind,
    Outcome,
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
)

_CLIMB_CATEGORIES = tuple(ClimbCategory)
_WEAKEST_STATUS_FIRST = (
    ResultStatus.PROVISIONAL,
    ResultStatus.CORRECTED,
    ResultStatus.OFFICIAL,
)


class ClassificationKind(StrEnum):
    GENERAL = "general"
    POINTS = "points"
    MOUNTAINS = "mountains"
    YOUTH = "youth"


@dataclass(frozen=True, slots=True, kw_only=True)
class StandingsRow:
    rank: int
    start_number: int
    score: int
    gap: int
    # Missing if the rider was not ranked after the previous stage that counted.
    movement: int | None = None


@dataclass(frozen=True, slots=True, kw_only=True)
class Standings:
    kind: ClassificationKind
    after_stage: int
    status: ResultStatus
    rows: tuple[StandingsRow, ...]


@dataclass(frozen=True, slots=True, kw_only=True)
class _Totals:
    """What a rider has collected so far, including the values that break ties."""

    time: int = 0
    hundredths: int = 0
    position_sum: int = 0
    last_position: int = 0
    points: int = 0
    stage_wins: int = 0
    sprint_wins: int = 0
    mountains: int = 0
    # First places on climbs, one number per category, hardest first.
    climb_wins: tuple[int, ...] = (0,) * len(_CLIMB_CATEGORIES)

    def add(self, stage: _Totals) -> _Totals:
        return _Totals(
            time=self.time + stage.time,
            hundredths=self.hundredths + stage.hundredths,
            position_sum=self.position_sum + stage.position_sum,
            last_position=stage.last_position,
            points=self.points + stage.points,
            stage_wins=self.stage_wins + stage.stage_wins,
            sprint_wins=self.sprint_wins + stage.sprint_wins,
            mountains=self.mountains + stage.mountains,
            climb_wins=tuple(
                before + new
                for before, new in zip(self.climb_wins, stage.climb_wins, strict=True)
            ),
        )


def calculate_standings(race: RaceData) -> list[Standings]:
    """Return every classification after every stage that counts, in stage order."""
    if race.format is RaceFormat.CLASSIC:
        return []

    young_riders = _find_young_riders(race)
    totals = {entry.start_number: _Totals() for entry in race.start_list}
    status = ResultStatus.OFFICIAL
    previous_ranks: dict[ClassificationKind, dict[int, int]] = {}
    all_standings: list[Standings] = []

    for stage, results in _find_counting_stages(race):
        totals = _add_stage(totals, stage, results)
        status = min(status, results.status, key=_WEAKEST_STATUS_FIRST.index)

        for kind, scores in _rank_riders(totals, young_riders).items():
            rows = _build_rows(scores, previous_ranks.get(kind, {}))
            previous_ranks[kind] = {row.start_number: row.rank for row in rows}
            all_standings.append(
                Standings(kind=kind, after_stage=stage.number, status=status, rows=rows)
            )

    return all_standings


def _find_young_riders(race: RaceData) -> frozenset[int] | None:
    """Return the riders of the youth classification, or None if the race has none."""
    limit = race.youth_born_on_or_after
    if limit is None:
        return None
    return frozenset(
        entry.start_number for entry in race.start_list if entry.date_of_birth >= limit
    )


def _find_counting_stages(race: RaceData) -> list[tuple[Stage, ResultSet]]:
    return [
        (stage, stage.results)
        for stage in sorted(race.stages, key=lambda stage: stage.number)
        if stage.progress is not Progress.CANCELLED
        and stage.results is not None
        and stage.results.is_finish_recorded
    ]


def _add_stage(
    totals: Mapping[int, _Totals], stage: Stage, results: ResultSet
) -> dict[int, _Totals]:
    """Add a stage to the totals, and leave out riders who did not finish it.

    Results of riders who left the race earlier stay on record, but are ignored.
    """
    outcomes = {outcome.start_number: outcome for outcome in results.outcomes}
    missing = totals.keys() - outcomes.keys()
    if missing:
        message = f"Stage {stage.number} has no outcome for riders {sorted(missing)}"
        raise ValueError(message)

    places: dict[int, list[tuple[ScoringLocation, int]]] = {}
    locations = {location.id: location for location in stage.locations}
    for passage in results.passages:
        places.setdefault(passage.start_number, []).append(
            (locations[passage.location_id], passage.place)
        )
    penalties: dict[int, list[Penalty]] = {}
    for penalty in results.penalties:
        penalties.setdefault(penalty.start_number, []).append(penalty)
    finish = next(
        location for location in stage.locations if location.kind is LocationKind.FINISH
    )

    return {
        number: total.add(
            _total_one_stage(
                outcomes[number],
                finish,
                places.get(number, []),
                penalties.get(number, []),
            )
        )
        for number, total in totals.items()
        if outcomes[number].outcome is Outcome.FINISHED
    }


def _total_one_stage(
    outcome: StageOutcome,
    finish: ScoringLocation,
    places: Iterable[tuple[ScoringLocation, int]],
    penalties: Iterable[Penalty],
) -> _Totals:
    position = outcome.position
    awarded_time = outcome.awarded_time
    if position is None or awarded_time is None:
        message = (
            f"Rider {outcome.start_number} finished without a position or awarded time"
        )
        raise ValueError(message)

    time = awarded_time - _award(finish.bonuses, position)
    points = _award(finish.points, position)
    mountains = 0
    sprint_wins = 0
    climb_wins = dict.fromkeys(_CLIMB_CATEGORIES, 0)

    for location, place in places:
        if location.kind is LocationKind.CLIMB:
            mountains += _award(location.points, place)
            if place == 1 and location.climb_category is not None:
                climb_wins[location.climb_category] += 1
        else:
            time -= _award(location.bonuses, place)
            points += _award(location.points, place)
            sprint_wins += place == 1

    for penalty in penalties:
        match penalty.type:
            case PenaltyType.TIME:
                time += penalty.amount
            case PenaltyType.POINTS:
                points -= penalty.amount
            case PenaltyType.MOUNTAINS:
                mountains -= penalty.amount

    return _Totals(
        time=time,
        hundredths=outcome.hundredths or 0,
        position_sum=position,
        last_position=position,
        points=points,
        stage_wins=int(position == 1),
        sprint_wins=sprint_wins,
        mountains=mountains,
        climb_wins=tuple(climb_wins.values()),
    )


def _award(amounts: tuple[int, ...], place: int) -> int:
    return amounts[place - 1] if place <= len(amounts) else 0


def _rank_riders(
    totals: Mapping[int, _Totals], young_riders: frozenset[int] | None
) -> dict[ClassificationKind, list[tuple[int, int]]]:
    """Return the riders of each classification in order, as pairs of start number and score.

    Ties are broken as described in UCI articles 2.6.015 and 2.6.017.
    """

    def general_key(number: int) -> tuple[int, ...]:
        total = totals[number]
        return (
            total.time,
            total.hundredths,
            total.position_sum,
            total.last_position,
            number,
        )

    general = sorted(totals, key=general_key)
    general_rank = {number: rank for rank, number in enumerate(general)}

    def points_key(number: int) -> tuple[int, ...]:
        total = totals[number]
        return (
            -total.points,
            -total.stage_wins,
            -total.sprint_wins,
            general_rank[number],
        )

    def mountains_key(number: int) -> tuple[int, ...]:
        total = totals[number]
        return (
            -total.mountains,
            *(-wins for wins in total.climb_wins),
            general_rank[number],
        )

    points = sorted((n for n in totals if totals[n].points > 0), key=points_key)
    mountains = sorted(
        (n for n in totals if totals[n].mountains > 0), key=mountains_key
    )

    ranked = {
        ClassificationKind.GENERAL: [(n, totals[n].time) for n in general],
        ClassificationKind.POINTS: [(n, totals[n].points) for n in points],
        ClassificationKind.MOUNTAINS: [(n, totals[n].mountains) for n in mountains],
    }
    if young_riders is not None:
        ranked[ClassificationKind.YOUTH] = [
            (n, totals[n].time) for n in general if n in young_riders
        ]
    return ranked


def _build_rows(
    scores: list[tuple[int, int]], previous_ranks: Mapping[int, int]
) -> tuple[StandingsRow, ...]:
    return tuple(
        StandingsRow(
            rank=rank,
            start_number=number,
            score=score,
            gap=abs(score - scores[0][1]),
            movement=previous_ranks[number] - rank
            if number in previous_ranks
            else None,
        )
        for rank, (number, score) in enumerate(scores, start=1)
    )
