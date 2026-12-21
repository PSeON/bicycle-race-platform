"""Records who changed what (INT-5).

Entries are never deleted. Only two changes touch them: deleting personal data removes it from
entries too (PRV-6), and deleting a race keeps its name in place of the link.
"""

import re
from collections.abc import Mapping
from datetime import datetime

from sqlalchemy import Text, and_, or_, select, update
from sqlalchemy.orm import Session, joinedload

from app.data.models import ChangeLogEntry, Race, Role
from app.services.accounts import SignedInUser
from app.services.races import is_visible_to

PAGE_SIZE = 50


def add_log_entry(
    session: Session,
    *,
    race_id: int | None,
    by: SignedInUser,
    now: datetime,
    action: str,
    old_value: object = None,
    new_value: object = None,
    race_name: str | None = None,
) -> None:
    session.add(
        ChangeLogEntry(
            race_id=race_id,
            race_name=race_name,
            at=now,
            user_id=by.id,
            action=action,
            old_value=old_value,
            new_value=new_value,
            is_simulated=by.is_simulation,
        )
    )


def get_log_entries(
    session: Session,
    *,
    user: SignedInUser,
    race_id: int | None = None,
    before: int | None = None,
) -> list[ChangeLogEntry]:
    """Return one page of entries, newest first, optionally older than a given entry.

    Without a race, return the entries of every race the user works with. Entries without a race
    can name races of other organisers, such as a deleted draft. The administrator sees them all,
    and organisers only those of their own changes.
    """
    query = (
        select(ChangeLogEntry)
        .order_by(ChangeLogEntry.id.desc())
        .limit(PAGE_SIZE)
        .options(joinedload(ChangeLogEntry.user), joinedload(ChangeLogEntry.race))
    )
    if race_id is not None:
        query = query.where(ChangeLogEntry.race_id == race_id)
    if user.role is not Role.ADMIN:
        visible = ChangeLogEntry.race_id.in_(select(Race.id).where(is_visible_to(user)))
        if user.role is Role.ORGANISER:
            own = and_(
                ChangeLogEntry.race_id.is_(None), ChangeLogEntry.user_id == user.id
            )
            visible = or_(visible, own)
        query = query.where(visible)
    if before is not None:
        query = query.where(ChangeLogEntry.id < before)
    return list(session.scalars(query))


def detach_race(session: Session, race: Race) -> None:
    """Keep the entries of a race that is about to be deleted, with its name."""
    session.execute(
        update(ChangeLogEntry)
        .where(ChangeLogEntry.race_id == race.id)
        .values(race_id=None, race_name=race.name)
        .execution_options(synchronize_session=False)
    )


def remove_personal_data(
    session: Session,
    *,
    name: str,
    replacement: str,
    detail_fields: tuple[str, ...],
    exact_values: tuple[str, ...] = (),
) -> None:
    """Remove a deleted rider or team from every entry that mentions them.

    The name becomes the replacement in actions, values and keys. In entries about them, such as
    "changed the rider …", the other details are removed too. Two riders with the same name
    cannot be told apart in the log, so both lose their name there.
    """
    mentions = re.compile(rf"(?<!\w){re.escape(name)}(?!\w)")
    entries = session.scalars(
        select(ChangeLogEntry).where(
            or_(
                ChangeLogEntry.action.contains(name, autoescape=True),
                ChangeLogEntry.old_value.cast(Text).contains(name, autoescape=True),
                ChangeLogEntry.new_value.cast(Text).contains(name, autoescape=True),
            )
        )
    )
    removed = {name: replacement, **dict.fromkeys(exact_values)}
    for entry in entries:
        is_about_them = mentions.search(entry.action) is not None
        entry.action = mentions.sub(replacement, entry.action)
        entry.old_value = _clean(
            entry.old_value, removed, detail_fields, is_about_them=is_about_them
        )
        entry.new_value = _clean(
            entry.new_value, removed, detail_fields, is_about_them=is_about_them
        )


def _clean(
    value: object,
    removed: Mapping[str, str | None],
    detail_fields: tuple[str, ...],
    *,
    is_about_them: bool = False,
) -> object:
    """Replace removed values anywhere, and the details next to a removed name."""
    if isinstance(value, str):
        return removed.get(value, value)
    if isinstance(value, list):
        return [_clean(item, removed, detail_fields) for item in value]
    if isinstance(value, dict):
        mentions_them = is_about_them or any(
            item in removed for item in value.values() if isinstance(item, str)
        )
        return {
            (removed.get(key) or key): None
            if mentions_them and key in detail_fields
            else _clean(item, removed, detail_fields)
            for key, item in value.items()
        }
    return value
