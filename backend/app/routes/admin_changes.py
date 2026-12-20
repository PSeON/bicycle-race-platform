"""The change log of a race."""

from datetime import datetime

from fastapi import APIRouter
from pydantic import JsonValue

from app.routes.dependencies import CurrentUser, Sessions
from app.routes.messages import Message
from app.services.change_log import PAGE_SIZE, get_log_entries
from app.services.races import get_race

router = APIRouter(prefix="/races/{slug}/changes", tags=["changes"])


class ChangeOutput(Message):
    id: int
    at: datetime
    by: str
    action: str
    old_value: JsonValue
    new_value: JsonValue
    is_simulated: bool


class ChangesOutput(Message):
    changes: list[ChangeOutput]
    # Send it as "before" to get older entries. Missing on the last page.
    next_before: int | None


@router.get("")
def get_changes(
    slug: str, user: CurrentUser, sessions: Sessions, before: int | None = None
) -> ChangesOutput:
    with sessions() as session:
        race = get_race(session, slug, user=user)
        entries = get_log_entries(session, race_id=race.id, before=before)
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
                )
                for entry in entries
            ],
            next_before=entries[-1].id if len(entries) == PAGE_SIZE else None,
        )
