"""Records who changed what (INT-5). No code changes or deletes entries."""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.data.models import ChangeLogEntry

PAGE_SIZE = 50


def add_log_entry(
    session: Session,
    *,
    race_id: int | None,
    user_id: int,
    now: datetime,
    action: str,
    old_value: object = None,
    new_value: object = None,
) -> None:
    session.add(
        ChangeLogEntry(
            race_id=race_id,
            at=now,
            user_id=user_id,
            action=action,
            old_value=old_value,
            new_value=new_value,
        )
    )


def get_log_entries(
    session: Session, *, race_id: int, before: int | None = None
) -> list[ChangeLogEntry]:
    """Return one page of entries, newest first, optionally older than a given entry."""
    query = (
        select(ChangeLogEntry)
        .where(ChangeLogEntry.race_id == race_id)
        .order_by(ChangeLogEntry.id.desc())
        .limit(PAGE_SIZE)
        .options(joinedload(ChangeLogEntry.user))
    )
    if before is not None:
        query = query.where(ChangeLogEntry.id < before)
    return list(session.scalars(query))
