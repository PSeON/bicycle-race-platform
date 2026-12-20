"""The change log, of one race or of everything."""

from datetime import datetime

from fastapi import APIRouter
from pydantic import JsonValue

from app.data.models import ChangeLogEntry, Role
from app.routes.dependencies import CurrentUser, Sessions
from app.routes.messages import Message
from app.services.change_log import PAGE_SIZE, get_log_entries
from app.services.races import get_race

router = APIRouter(tags=["changes"])


class ChangeOutput(Message):
    id: int
    at: datetime
    by: str
    action: str
    old_value: JsonValue
    new_value: JsonValue
    is_simulated: bool
    # The race it belongs to. Missing for teams, riders and series, and for deleted races,
    # which keep only their name.
    race_slug: str | None = None
    race_name: str | None = None


class ChangesOutput(Message):
    changes: list[ChangeOutput]
    # Send it as "before" to get older entries. Missing on the last page.
    next_before: int | None


@router.get("/races/{slug}/changes")
def get_changes(
    slug: str, user: CurrentUser, sessions: Sessions, before: int | None = None
) -> ChangesOutput:
    with sessions() as session:
        race = get_race(session, slug, user=user)
        return _to_output(get_log_entries(session, race_id=race.id, before=before))


@router.get("/changes")
def get_all_changes(
    user: CurrentUser, sessions: Sessions, before: int | None = None
) -> ChangesOutput:
    """Return the log of everything. Commissaires see only that of published races (SEC-2)."""
    with sessions() as session:
        entries = get_log_entries(
            session, with_drafts=user.role is Role.ORGANISER, before=before
        )
        return _to_output(entries)


def _to_output(entries: list[ChangeLogEntry]) -> ChangesOutput:
    return ChangesOutput(
        changes=[
            ChangeOutput(
                id=entry.id,
                at=entry.at,
                by=entry.user.name,
                action=entry.action,
                old_value=entry.old_value,
                new_value=entry.new_value,
                is_simulated=entry.is_simulated,
                race_slug=entry.race.slug if entry.race else None,
                race_name=entry.race.name if entry.race else entry.race_name,
            )
            for entry in entries
        ],
        next_before=entries[-1].id if len(entries) == PAGE_SIZE else None,
    )
