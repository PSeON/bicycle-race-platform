"""Records, confirms and corrects the results of a stage."""

from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass, replace
from datetime import datetime

from sqlalchemy import delete, insert, select
from sqlalchemy.orm import Session

from app.data import models
from app.data.races import get_start_list, to_race_data
from app.domain.corrections import (
    complete_later_finishes,
    replace_results,
    sort_outcomes,
)
from app.domain.race import (
    LocationKind,
    Outcome,
    Passage,
    Penalty,
    Progress,
    RaceData,
    ResultSet,
    ResultStatus,
    StageOutcome,
)
from app.domain.riders import find_riders_in_race
from app.domain.validation import (
    Problem,
    find_finish_problems,
    find_passage_problems,
    find_penalty_problems,
    find_withdrawal_problems,
)
from app.services.accounts import SignedInUser
from app.services.change_log import add_log_entry
from app.services.errors import InvalidInput, NotFound, VersionConflict, WrongStatus
from app.services.races import get_race, get_stage
from app.services.standings import replace_standings


@dataclass(frozen=True, slots=True, kw_only=True)
class RecordedResults:
    """The results of a stage, with what is needed to change them."""

    # Version 0 means that nothing has been recorded yet.
    version: int
    last_changed_at: datetime | None
    results: ResultSet
    riders_in_race: tuple[int, ...]
    # The simulation still has results to record.
    is_simulation_running: bool


@dataclass(frozen=True, slots=True, kw_only=True)
class _Section:
    """A part of the results that is saved as a whole."""

    name: str
    # The list in the request, for pointing at mistakes.
    field: str
    apply: Callable[[ResultSet], ResultSet]
    find_problems: Callable[[RaceData], list[Problem]]
    get_value: Callable[[ResultSet], list[dict[str, object]]]


def get_results(
    session: Session, *, slug: str, stage_number: int, user: SignedInUser
) -> RecordedResults:
    race = get_race(session, slug, user=user)
    stage = get_stage(race, stage_number)
    return _describe(session, stage, to_race_data(race))


def save_withdrawals(
    session: Session,
    *,
    slug: str,
    stage_number: int,
    version: int,
    withdrawals: Sequence[StageOutcome],
    by: SignedInUser,
    now: datetime,
) -> RecordedResults:
    """Save non-starters and abandons during the stage."""

    def apply(results: ResultSet) -> ResultSet:
        if results.is_finish_recorded:
            message = "The finish is recorded, so change withdrawals there."
            raise WrongStatus(message)
        return replace(results, outcomes=sort_outcomes(tuple(withdrawals)))

    section = _Section(
        name="withdrawals",
        field="outcomes",
        apply=apply,
        find_problems=lambda race: find_withdrawal_problems(
            race, stage_number, withdrawals
        ),
        get_value=lambda results: _to_log(results.outcomes),
    )
    return _save(session, slug, stage_number, version, section, by=by, now=now)


def save_finish(
    session: Session,
    *,
    slug: str,
    stage_number: int,
    version: int,
    outcomes: Sequence[StageOutcome],
    by: SignedInUser,
    now: datetime,
) -> RecordedResults:
    """Save an outcome for everyone in the race. From then on, the stage counts."""
    section = _Section(
        name="finish",
        field="outcomes",
        apply=lambda results: replace(
            results, outcomes=sort_outcomes(tuple(outcomes)), is_finish_recorded=True
        ),
        find_problems=lambda race: find_finish_problems(race, stage_number, outcomes),
        # Withdrawals saved before the finish have their own entry in the change log.
        get_value=lambda results: (
            _to_log(results.outcomes) if results.is_finish_recorded else []
        ),
    )
    return _save(session, slug, stage_number, version, section, by=by, now=now)


def save_passages(
    session: Session,
    *,
    slug: str,
    stage_number: int,
    location_id: int,
    version: int,
    start_numbers: Sequence[int],
    by: SignedInUser,
    now: datetime,
) -> RecordedResults:
    """Save the order of riders at one sprint or climb."""
    race = get_race(session, slug, user=by, lock=True)
    location = next(
        (
            location
            for location in get_stage(race, stage_number).locations
            if location.id == location_id and location.kind is not LocationKind.FINISH
        ),
        None,
    )
    if location is None:
        message = "This sprint or climb does not exist."
        raise NotFound(message)

    passages = tuple(
        Passage(location_id=location_id, start_number=number, place=place)
        for place, number in enumerate(start_numbers, start=1)
    )

    def get_passages(results: ResultSet) -> tuple[Passage, ...]:
        return tuple(p for p in results.passages if p.location_id == location_id)

    def apply(results: ResultSet) -> ResultSet:
        others = (p for p in results.passages if p.location_id != location_id)
        return replace(
            results,
            passages=tuple(
                sorted((*others, *passages), key=lambda p: (p.location_id, p.place))
            ),
        )

    section = _Section(
        name=f"order at {location.name}",
        field="start_numbers",
        apply=apply,
        # The place follows from the order, so mistakes always concern the number itself.
        find_problems=lambda race: [
            replace(problem, field=None)
            for problem in find_passage_problems(race, stage_number, passages)
        ],
        get_value=lambda results: _to_log(get_passages(results)),
    )
    return _save(session, slug, stage_number, version, section, by=by, now=now)


def save_penalties(
    session: Session,
    *,
    slug: str,
    stage_number: int,
    version: int,
    penalties: Sequence[Penalty],
    by: SignedInUser,
    now: datetime,
) -> RecordedResults:
    """Save all penalties of a stage."""
    section = _Section(
        name="penalties",
        field="penalties",
        apply=lambda results: replace(results, penalties=tuple(penalties)),
        find_problems=lambda race: find_penalty_problems(race, stage_number, penalties),
        get_value=lambda results: _to_log(results.penalties),
    )
    return _save(session, slug, stage_number, version, section, by=by, now=now)


def confirm_results(
    session: Session,
    *,
    slug: str,
    stage_number: int,
    version: int,
    by: SignedInUser,
    now: datetime,
) -> RecordedResults:
    """Make provisional results official."""
    race = get_race(session, slug, user=by, lock=True)
    stage = get_stage(race, stage_number)
    data = to_race_data(race)
    current = stage.results

    if stage.progress is not Progress.FINISHED:
        message = "Results can be confirmed only once the stage is finished."
        raise WrongStatus(message)
    if current is None or not current.is_finish_recorded:
        message = "Record the finish before confirming the results."
        raise WrongStatus(message)
    if current.status is not ResultStatus.PROVISIONAL:
        return _describe(session, stage, data)
    _check_version(current, version)

    current.status = ResultStatus.OFFICIAL
    current.version += 1
    race.version += 1
    add_log_entry(
        session,
        race_id=race.id,
        by=by,
        now=now,
        action=f"confirmed the results of stage {stage_number}",
        old_value={"status": ResultStatus.PROVISIONAL},
        new_value={"status": ResultStatus.OFFICIAL},
    )
    data = to_race_data(race)
    replace_standings(session, race, data)
    return _describe(session, stage, data)


def _save(
    session: Session,
    slug: str,
    stage_number: int,
    version: int,
    section: _Section,
    *,
    by: SignedInUser,
    now: datetime,
) -> RecordedResults:
    """Follow the steps in docs/3-architecture.md, "Saving changes"."""
    race = get_race(session, slug, user=by, lock=True)
    stage = get_stage(race, stage_number)
    _check_recordable(stage)

    before = to_race_data(race)
    old = _get_result_set(before, stage_number)
    new = section.apply(old)
    if new == old:
        # A repeated save, for example after losing the answer to the first one.
        return _describe(session, stage, before)
    _check_version(stage.results, version)

    problems = section.find_problems(before)
    if problems:
        raise InvalidInput(
            [(_locate(section.field, problem), problem.message) for problem in problems]
        )

    after = replace_results(before, stage_number, new)
    after = complete_later_finishes(after, stage_number)
    _store_changed_stages(session, race, before, after, now)

    old_value = section.get_value(old)
    add_log_entry(
        session,
        race_id=race.id,
        by=by,
        now=now,
        action=f"{'changed' if old_value else 'recorded'} the {section.name} of stage {stage_number}",
        old_value=old_value or None,
        new_value=section.get_value(new),
    )
    _log_added_non_starters(session, race, before, after, stage_number, by=by, now=now)

    race.version += 1
    replace_standings(session, race, after)
    return _describe(session, stage, after)


def _check_recordable(stage: models.Stage) -> None:
    match stage.progress:
        case Progress.UPCOMING:
            message = "Results can be recorded only once the stage is in progress."
            raise WrongStatus(message)
        case Progress.CANCELLED:
            message = "This stage was cancelled, so its results cannot be changed."
            raise WrongStatus(message)
        case Progress.IN_PROGRESS | Progress.FINISHED:
            pass


def _check_version(results: models.ResultSet | None, version: int) -> None:
    if version != (results.version if results else 0):
        message = "Someone else has changed these results since you opened them."
        raise VersionConflict(message)


def _get_result_set(race: RaceData, stage_number: int) -> ResultSet:
    stage = next(stage for stage in race.stages if stage.number == stage_number)
    return stage.results or ResultSet()


def is_simulation_running(session: Session, stage_id: int) -> bool:
    steps = select(models.SimulationStep.id).where(
        models.SimulationStep.stage_id == stage_id, ~models.SimulationStep.is_done
    )
    return session.scalar(select(steps.exists())) is True


def _describe(session: Session, stage: models.Stage, data: RaceData) -> RecordedResults:
    results = stage.results
    return RecordedResults(
        version=results.version if results else 0,
        last_changed_at=results.last_changed_at if results else None,
        results=_get_result_set(data, stage.number),
        riders_in_race=tuple(sorted(find_riders_in_race(data, stage.number))),
        is_simulation_running=is_simulation_running(session, stage.id),
    )


def _locate(field: str, problem: Problem) -> tuple[str | int, ...]:
    return tuple(
        part for part in (field, problem.index, problem.field) if part is not None
    )


def _store_changed_stages(
    session: Session,
    race: models.Race,
    before: RaceData,
    after: RaceData,
    now: datetime,
) -> None:
    entry_ids = {entry.start_number: entry.id for entry in get_start_list(race)}
    for stage in race.stages:
        new = _get_result_set(after, stage.number)
        if new == _get_result_set(before, stage.number):
            continue
        results = stage.results
        if results is None:
            results = stage.results = models.ResultSet(version=0)
        results.version += 1
        results.status = new.status
        results.is_finish_recorded = new.is_finish_recorded
        results.last_changed_at = now
        session.flush()
        _store_rows(session, results.id, new, entry_ids)


def _store_rows(
    session: Session, result_set_id: int, results: ResultSet, entry_ids: dict[int, int]
) -> None:
    """Replace all rows of a result set. Updating them one by one could break unique positions."""

    def to_row(item: StageOutcome | Passage | Penalty) -> dict[str, object]:
        row = asdict(item)
        row["start_list_entry_id"] = entry_ids[row.pop("start_number")]
        return {**row, "result_set_id": result_set_id}

    for model, items in (
        (models.StageOutcome, results.outcomes),
        (models.Passage, results.passages),
        (models.Penalty, results.penalties),
    ):
        session.execute(delete(model).where(model.result_set_id == result_set_id))
        if items:
            session.execute(insert(model), [to_row(item) for item in items])


def _log_added_non_starters(
    session: Session,
    race: models.Race,
    before: RaceData,
    after: RaceData,
    changed_stage: int,
    *,
    by: SignedInUser,
    now: datetime,
) -> None:
    for stage in after.stages:
        if stage.number == changed_stage:
            continue
        old = _get_result_set(before, stage.number)
        new = _get_result_set(after, stage.number)
        if new != old:
            add_log_entry(
                session,
                race_id=race.id,
                by=by,
                now=now,
                action=(
                    f'added "{Outcome.DID_NOT_START}" to the finish of stage {stage.number}'
                    f" after the change of stage {changed_stage}"
                ),
                old_value=_to_log(old.outcomes),
                new_value=_to_log(new.outcomes),
            )


def _to_log(
    items: Sequence[StageOutcome | Passage | Penalty],
) -> list[dict[str, object]]:
    return [
        {name: value for name, value in asdict(item).items() if value is not None}
        for item in items
    ]
