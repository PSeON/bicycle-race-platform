"""Starts, finishes and cancels stages and races."""

from datetime import datetime

from sqlalchemy.orm import Session

from app.data.models import Race, Stage
from app.data.races import to_race_data
from app.domain.race import Progress
from app.services.accounts import SignedInUser
from app.services.errors import WrongStatus
from app.services.races import get_stage
from app.services.setup_changes import get_race_for_setup, record_change, reload_race
from app.services.standings import replace_standings

_OVER = (Progress.FINISHED, Progress.CANCELLED)


def start_stage(
    session: Session, *, slug: str, stage_number: int, by: SignedInUser, now: datetime
) -> Race:
    """Start a stage. The first one also starts the race, and locks the start list."""
    race = get_race_for_setup(session, slug, by=by)
    stage = get_stage(race, stage_number)
    if stage.progress is Progress.IN_PROGRESS:
        return race
    if not race.is_published:
        message = "Publish the race before starting a stage."
        raise WrongStatus(message)
    if stage.progress is not Progress.UPCOMING:
        raise _wrong_stage_status(stage)
    for earlier in race.stages:
        if earlier.number < stage_number and earlier.progress not in _OVER:
            message = f"Finish or cancel stage {earlier.number} first."
            raise WrongStatus(message)

    race_starts = race.progress is Progress.UPCOMING
    if race_starts:
        race.progress = Progress.IN_PROGRESS
    return _set_stage_progress(
        session,
        race,
        stage,
        Progress.IN_PROGRESS,
        action=f"started stage {stage_number}" + (" and the race" * race_starts),
        by=by,
        now=now,
        series_ids=(race.series_id,) if race_starts else (),
    )


def finish_stage(
    session: Session, *, slug: str, stage_number: int, by: SignedInUser, now: datetime
) -> Race:
    """Mark a stage as finished, so its results can be confirmed."""
    race = get_race_for_setup(session, slug, by=by)
    stage = get_stage(race, stage_number)
    if stage.progress is Progress.FINISHED:
        return race
    if stage.progress is not Progress.IN_PROGRESS:
        raise _wrong_stage_status(stage)
    return _set_stage_progress(
        session,
        race,
        stage,
        Progress.FINISHED,
        action=f"finished stage {stage_number}",
        by=by,
        now=now,
    )


def cancel_stage(
    session: Session, *, slug: str, stage_number: int, by: SignedInUser, now: datetime
) -> Race:
    """Cancel a stage, so it counts for nothing. Its recorded results stay on record."""
    race = get_race_for_setup(session, slug, by=by)
    stage = get_stage(race, stage_number)
    if stage.progress is Progress.CANCELLED:
        return race
    if not race.is_published:
        message = "This race is still a draft, so remove the stage instead."
        raise WrongStatus(message)
    if stage.progress is Progress.FINISHED:
        raise _wrong_stage_status(stage)
    return _set_stage_progress(
        session,
        race,
        stage,
        Progress.CANCELLED,
        action=f"cancelled stage {stage_number}",
        by=by,
        now=now,
    )


def finish_race(
    session: Session, *, slug: str, by: SignedInUser, now: datetime
) -> Race:
    """Mark a race as finished, once none of its stages are left."""
    race = get_race_for_setup(session, slug, by=by)
    if race.progress is Progress.FINISHED:
        return race
    if race.progress is not Progress.IN_PROGRESS:
        message = "Only a race in progress can be finished."
        raise WrongStatus(message)
    unfinished = [stage.number for stage in race.stages if stage.progress not in _OVER]
    if unfinished:
        message = f"Finish or cancel stage {unfinished[0]} first."
        raise WrongStatus(message)
    return _set_race_progress(
        session, race, Progress.FINISHED, action="finished the race", by=by, now=now
    )


def cancel_race(
    session: Session, *, slug: str, by: SignedInUser, now: datetime
) -> Race:
    """Cancel a race, with every stage that is not finished yet."""
    race = get_race_for_setup(session, slug, by=by)
    if race.progress is Progress.CANCELLED:
        return race
    if not race.is_published:
        message = "This race is still a draft, so nobody else can see it."
        raise WrongStatus(message)
    if race.progress is Progress.FINISHED:
        message = "A finished race cannot be cancelled."
        raise WrongStatus(message)
    for stage in race.stages:
        if stage.progress not in _OVER:
            stage.progress = Progress.CANCELLED
    return _set_race_progress(
        session, race, Progress.CANCELLED, action="cancelled the race", by=by, now=now
    )


def _set_stage_progress(
    session: Session,
    race: Race,
    stage: Stage,
    progress: Progress,
    *,
    action: str,
    by: SignedInUser,
    now: datetime,
    series_ids: tuple[int | None, ...] = (),
) -> Race:
    old = stage.progress
    stage.progress = progress
    record_change(
        session,
        race,
        by=by,
        now=now,
        action=action,
        old={"progress": old},
        new={"progress": progress},
        series_ids=series_ids,
    )
    return _recalculate(session, race)


def _set_race_progress(
    session: Session,
    race: Race,
    progress: Progress,
    *,
    action: str,
    by: SignedInUser,
    now: datetime,
) -> Race:
    old = race.progress
    race.progress = progress
    record_change(
        session,
        race,
        by=by,
        now=now,
        action=action,
        old={"progress": old},
        new={"progress": progress},
        series_ids=(race.series_id,),
    )
    return _recalculate(session, race)


def _recalculate(session: Session, race: Race) -> Race:
    """A stage that is cancelled may already have results, which no longer count."""
    race = reload_race(session, race.slug)
    replace_standings(session, race, to_race_data(race))
    return race


def _wrong_stage_status(stage: Stage) -> WrongStatus:
    return WrongStatus(
        f"Stage {stage.number} is {stage.progress}, so this is not possible."
    )
