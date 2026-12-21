"""Manages the accounts of organisers and commissaires, and who works with which race.

The administrator manages every account. Organisers can add commissaires and choose those of
their own races. Accounts are deactivated, never deleted, because the change log names them.
"""

from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data.models import Race, Role, User
from app.services.accounts import (
    SignedInUser,
    create_account,
    end_sessions_of,
    find_user,
)
from app.services.change_log import add_log_entry
from app.services.errors import Forbidden, InvalidInput, NotFound
from app.services.setup_changes import get_race_for_setup, lock_setup, reload_race


def get_users(session: Session, *, user: SignedInUser) -> list[User]:
    """Return every account to the administrator, and the active commissaires to organisers."""
    query = select(User).order_by(User.name, User.id)
    if user.role is not Role.ADMIN:
        query = query.where(User.role == Role.COMMISSAIRE, User.is_active)
    return list(session.scalars(query))


def check_can_create(role: Role, by: SignedInUser) -> None:
    if role is Role.ADMIN:
        message = "There is only one administrator."
        raise Forbidden(message)
    if role is not Role.COMMISSAIRE and by.role is not Role.ADMIN:
        message = "Only the administrator can add organisers."
        raise Forbidden(message)


def create_user(
    session: Session,
    *,
    username: str,
    name: str,
    role: Role,
    password_hash: str,
    by: SignedInUser,
    now: datetime,
) -> User:
    """Add an account. Its first password works only for choosing another one."""
    check_can_create(role, by)
    lock_setup(session)
    if find_user(session, username) is not None:
        raise InvalidInput([(("username",), "This username is already used.")])
    user = create_account(
        session,
        username=username,
        name=name,
        role=role,
        password_hash=password_hash,
        must_change_password=True,
    )
    session.flush()
    _log(
        session,
        by=by,
        now=now,
        action=f"added the {role} {name}",
        new={"username": user.username, "name": name},
    )
    return user


def update_user(
    session: Session,
    *,
    user_id: int,
    name: str | None = None,
    is_active: bool | None = None,
    by: SignedInUser,
    now: datetime,
) -> User:
    """Rename an account, or deactivate it, which signs the user out at once."""
    user = _get_user(session, user_id)
    if name is not None and name != user.name:
        _log(
            session,
            by=by,
            now=now,
            action=f"renamed the {user.role} {user.name}",
            old={"name": user.name},
            new={"name": name},
        )
        user.name = name
    if is_active is not None and is_active != user.is_active:
        if user.role is Role.ADMIN:
            message = "The administrator cannot be deactivated."
            raise Forbidden(message)
        verb = "reactivated" if is_active else "deactivated"
        _log(session, by=by, now=now, action=f"{verb} the {user.role} {user.name}")
        user.is_active = is_active
        if not is_active:
            end_sessions_of(session, user_id)
    return user


def reset_password(
    session: Session,
    *,
    user_id: int,
    password_hash: str,
    by: SignedInUser,
    now: datetime,
) -> User:
    """Give someone a password that works only for choosing another one."""
    user = _get_user(session, user_id)
    if user.id == by.id:
        message = "Change your own password instead."
        raise Forbidden(message)
    user.password_hash = password_hash
    user.must_change_password = True
    end_sessions_of(session, user_id)
    _log(
        session,
        by=by,
        now=now,
        action=f"reset the password of the {user.role} {user.name}",
    )
    return user


def set_commissaires(
    session: Session,
    *,
    slug: str,
    user_ids: Sequence[int],
    by: SignedInUser,
    now: datetime,
) -> Race:
    """Choose who may record the results of a race: any active commissaire."""
    race = get_race_for_setup(session, slug, by=by)
    assigned = {user.id for user in race.commissaires}
    users = {
        user.id: user
        for user in session.scalars(
            select(User).where(User.id.in_(user_ids), User.role == Role.COMMISSAIRE)
        )
        # Someone deactivated later can stay, so that saving does not fail because of them.
        if user.is_active or user.id in assigned
    }
    problems: list[tuple[tuple[str | int, ...], str]] = [
        (("user_ids", index), "This commissaire does not exist or is not active.")
        for index, user_id in enumerate(user_ids)
        if user_id not in users
    ]
    if problems:
        raise InvalidInput(problems)
    if users.keys() != assigned:
        old = [user.name for user in race.commissaires]
        race.commissaires = sorted(users.values(), key=lambda user: user.name)
        add_log_entry(
            session,
            race_id=race.id,
            by=by,
            now=now,
            action="changed the commissaires",
            old_value={"commissaires": old},
            new_value={"commissaires": [user.name for user in race.commissaires]},
        )
    return reload_race(session, slug)


def set_owner(
    session: Session, *, slug: str, user_id: int, by: SignedInUser, now: datetime
) -> Race:
    """Hand a race over to another organiser. The previous one no longer sees it."""
    race = get_race_for_setup(session, slug, by=by)
    if user_id == race.owner_id:
        return race
    owner = session.get(User, user_id)
    if owner is None or owner.role is not Role.ORGANISER or not owner.is_active:
        message = "This organiser does not exist or is not active."
        raise InvalidInput([(("user_id",), message)])
    add_log_entry(
        session,
        race_id=race.id,
        by=by,
        now=now,
        action="changed the owner",
        old_value={"owner": race.owner.name if race.owner else None},
        new_value={"owner": owner.name},
    )
    race.owner_id = owner.id
    return reload_race(session, slug)


def _get_user(session: Session, user_id: int) -> User:
    lock_setup(session)
    user = session.get(User, user_id)
    if user is None:
        message = "This user does not exist."
        raise NotFound(message)
    return user


def _log(
    session: Session,
    *,
    by: SignedInUser,
    now: datetime,
    action: str,
    old: dict[str, str] | None = None,
    new: dict[str, str] | None = None,
) -> None:
    add_log_entry(
        session,
        race_id=None,
        by=by,
        now=now,
        action=action,
        old_value=old,
        new_value=new,
    )
