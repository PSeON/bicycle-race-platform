"""Plays out a stage in a few minutes, for demos.

Starting it plans every result in the database. Each step is then carried out when it is due,
through the same services a commissaire uses. See "Startup, seed data and simulation" in
docs/3-architecture.md.
"""

from collections.abc import Iterable
from dataclasses import asdict, replace
from datetime import datetime, timedelta
from random import Random
from typing import Any

from sqlalchemy import delete, exists, select
from sqlalchemy.orm import Session, joinedload

from app.data.models import Race, SimulatedAction, SimulationStep, Stage
from app.data.races import to_race_data
from app.domain.race import LocationKind, Outcome, StageOutcome
from app.domain.riders import find_riders_in_race
from app.domain.validation import find_finish_problems
from app.seed.performance import (
    ROLE_COUNT,
    Strengths,
    invent_strengths,
    race_to_sprint,
    race_to_summit,
    ride_stage,
)
from app.services.accounts import SignedInUser, to_signed_in_user
from app.services.change_log import add_log_entry
from app.services.errors import Forbidden, ServiceError, WrongStatus
from app.services.progress import finish_stage, start_stage
from app.services.races import get_race, get_stage
from app.services.results import (
    RecordedResults,
    get_results,
    is_simulation_running,
    save_finish,
    save_passages,
)
from app.services.setup_changes import lock_setup, reload_race

# From the start of a stage to its finish. Sprints and climbs are spread over it by distance.
STAGE_DURATION = timedelta(minutes=2)


def start_simulation(
    session: Session,
    *,
    slug: str,
    stage_number: int,
    by: SignedInUser,
    now: datetime,
    rng: Random,
) -> RecordedResults:
    """Start a stage and plan its results. Doing it again while it runs changes nothing."""
    get_race(session, slug, user=by)
    if not by.is_demo:
        message = "Only demo accounts can simulate a stage."
        raise Forbidden(message)
    simulation = replace(by, is_simulation=True)
    race = start_stage(
        session, slug=slug, stage_number=stage_number, by=simulation, now=now
    )
    stage = get_stage(race, stage_number)
    if not is_simulation_running(session, stage.id):
        if stage.results is not None:
            message = "This stage already has results, so it cannot be simulated."
            raise WrongStatus(message)
        session.add_all(_plan_steps(race, stage, by=by, now=now, rng=rng))
        session.flush()
    return get_results(session, slug=slug, stage_number=stage_number, user=by)


def run_next_step(session: Session, now: datetime) -> bool:
    """Carry out one step that is due. Return whether there was one."""
    is_due = (~SimulationStep.is_done, SimulationStep.due_at <= now)
    if not session.scalar(select(exists().where(*is_due))):
        return False

    # Finishing a stage needs this lock too, and always takes it before that of the race.
    lock_setup(session)
    row = session.execute(
        select(SimulationStep, Stage.number, Race.slug)
        .join(SimulationStep.stage)
        .join(Stage.race)
        .where(*is_due)
        .order_by(SimulationStep.due_at, SimulationStep.stage_id, SimulationStep.order)
        .limit(1)
        .options(joinedload(SimulationStep.user, innerjoin=True))
        # Another copy of the API may be busy with it, or a commissaire may be saving.
        .with_for_update(of=Race, skip_locked=True)
    ).first()
    if row is None:
        return False
    step, stage_number, slug = row

    by = replace(to_signed_in_user(step.user), is_simulation=True)
    try:
        # If the step fails, only its own changes are undone.
        with session.begin_nested():
            _carry_out(session, step, slug, stage_number, by=by, now=now)
            step.is_done = True
    except ServiceError as error:
        _stop(session, step, slug, stage_number, by=by, now=now, reason=str(error))
    return True


def _plan_steps(
    race: Race, stage: Stage, *, by: SignedInUser, now: datetime, rng: Random
) -> list[SimulationStep]:
    data = to_race_data(race)
    in_race = find_riders_in_race(data, stage.number)
    riders = [rider for rider in _get_strengths(race) if rider.start_number in in_race]
    if not riders:
        message = "No riders are left in the race."
        raise WrongStatus(message)

    plan: list[tuple[timedelta, SimulatedAction, dict[str, Any]]] = []
    for location in stage.locations:
        if location.kind is LocationKind.FINISH or not location.points:
            continue
        contest = (
            race_to_sprint if location.kind is LocationKind.SPRINT else race_to_summit
        )
        plan.append(
            (
                STAGE_DURATION * float(location.km / stage.distance_km),
                SimulatedAction.PASSAGES,
                {
                    "location_id": location.id,
                    "start_numbers": contest(rng, riders, len(location.points)),
                },
            )
        )

    outcomes = ride_stage(
        rng, stage.type, tenths=int(stage.distance_km * 10), riders=riders
    )
    # Found now, not two minutes later, for example when an earlier stage has no finish.
    problems = find_finish_problems(data, stage.number, outcomes)
    if problems:
        raise WrongStatus(problems[0].message)
    finish = {"outcomes": [asdict(outcome) for outcome in outcomes]}
    plan.append((STAGE_DURATION, SimulatedAction.FINISH, finish))

    return [
        SimulationStep(
            stage_id=stage.id,
            order=order,
            user_id=by.id,
            due_at=now + delay,
            action=action,
            payload=payload,
        )
        for order, (delay, action, payload) in enumerate(plan, start=1)
    ]


def _get_strengths(race: Race) -> Iterable[Strengths]:
    """Give each rider the role of their place in the team, as the seed data does.

    The start number decides the rest, so a rider is equally strong on every simulated stage.
    """
    for team in race.team_entries:
        for index, entry in enumerate(team.riders):
            yield invent_strengths(
                Random(entry.start_number),  # noqa: S311 - not for security
                start_number=entry.start_number,
                role=index % ROLE_COUNT,
            )


def _carry_out(
    session: Session,
    step: SimulationStep,
    slug: str,
    stage_number: int,
    *,
    by: SignedInUser,
    now: datetime,
) -> None:
    # Nothing was recorded at the start and each step saves once, so any other version means that
    # someone changed the results.
    version = step.order - 1
    match step.action:
        case SimulatedAction.PASSAGES:
            save_passages(
                session,
                slug=slug,
                stage_number=stage_number,
                version=version,
                by=by,
                now=now,
                **step.payload,
            )
        case SimulatedAction.FINISH:
            save_finish(
                session,
                slug=slug,
                stage_number=stage_number,
                version=version,
                outcomes=[
                    _to_outcome(dict(values)) for values in step.payload["outcomes"]
                ],
                by=by,
                now=now,
            )
            finish_stage(session, slug=slug, stage_number=stage_number, by=by, now=now)


def _to_outcome(values: dict[str, Any]) -> StageOutcome:
    # JSON keeps the outcome as text.
    outcome = Outcome(values.pop("outcome"))
    return StageOutcome(outcome=outcome, **values)


def _stop(
    session: Session,
    step: SimulationStep,
    slug: str,
    stage_number: int,
    *,
    by: SignedInUser,
    now: datetime,
    reason: str,
) -> None:
    """Drop the remaining steps, and leave the results to the commissaire."""
    # Not checked for access: the commissaire may have been taken off the race in the meantime.
    race = reload_race(session, slug)
    session.execute(
        delete(SimulationStep).where(
            SimulationStep.stage_id == step.stage_id, ~SimulationStep.is_done
        )
    )
    add_log_entry(
        session,
        race_id=race.id,
        by=by,
        now=now,
        action=f"stopped the simulation of stage {stage_number}",
        new_value={"reason": reason},
    )
