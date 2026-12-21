"""Accounts and sessions of everyone who signs in."""

import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import delete, exists, func, select
from sqlalchemy.orm import Session, joinedload

from app.data.models import FailedSignIn, Role, User, UserSession
from app.services.errors import NotSignedIn, TooManyAttempts

SESSION_LIFETIME = timedelta(hours=12)
MAX_FAILED_SIGN_INS = 5
FAILED_SIGN_IN_WINDOW = timedelta(minutes=5)


@dataclass(frozen=True, slots=True, kw_only=True)
class SignedInUser:
    id: int
    name: str
    role: Role
    is_demo: bool = False
    must_change_password: bool = False
    # The race simulation acts for this user, which the change log shows.
    is_simulation: bool = False


def create_account(
    session: Session,
    *,
    username: str,
    name: str,
    role: Role,
    password_hash: str,
    is_demo: bool = False,
    must_change_password: bool = False,
) -> User:
    user = User(
        username=_normalise(username),
        name=name,
        role=role,
        password_hash=password_hash,
        is_demo=is_demo,
        must_change_password=must_change_password,
    )
    session.add(user)
    return user


def find_user(session: Session, username: str) -> User | None:
    return session.scalar(select(User).where(User.username == _normalise(username)))


def has_admin(session: Session) -> bool:
    return session.scalar(select(exists().where(User.role == Role.ADMIN))) is True


def get_account(session: Session, user_id: int) -> User:
    return session.scalars(select(User).where(User.id == user_id)).one()


def change_password(
    session: Session, *, user_id: int, password_hash: str, token: str | None
) -> User:
    """Set the password a user chose, and sign them out everywhere but in this browser."""
    user = get_account(session, user_id)
    user.password_hash = password_hash
    user.must_change_password = False
    end_sessions_of(session, user_id, except_token=token)
    return user


def check_sign_in_allowed(
    session: Session, *, username: str, address: str, now: datetime
) -> None:
    """Refuse after repeated failures (SEC-8).

    Failures are counted per username and network address. Otherwise anyone could keep a
    commissaire out of their account by entering wrong passwords for it.
    """
    failures = session.scalar(
        select(func.count())
        .select_from(FailedSignIn)
        .where(
            FailedSignIn.source == _hash_source(username, address),
            FailedSignIn.at > now - FAILED_SIGN_IN_WINDOW,
        )
    )
    if failures is not None and failures >= MAX_FAILED_SIGN_INS:
        message = "Too many failed attempts. Wait a few minutes, then try again."
        raise TooManyAttempts(message)


def record_failed_sign_in(
    session: Session, *, username: str, address: str, now: datetime
) -> None:
    session.execute(
        delete(FailedSignIn).where(FailedSignIn.at <= now - FAILED_SIGN_IN_WINDOW)
    )
    session.add(FailedSignIn(source=_hash_source(username, address), at=now))


def start_session(
    session: Session, *, user_id: int, username: str, address: str, now: datetime
) -> str:
    """Return the token of a new session. Only its hash is stored."""
    session.execute(delete(UserSession).where(UserSession.expires_at <= now))
    session.execute(
        delete(FailedSignIn).where(
            FailedSignIn.source == _hash_source(username, address)
        )
    )
    token = secrets.token_urlsafe(32)
    session.add(
        UserSession(
            token_hash=_hash(token), user_id=user_id, expires_at=now + SESSION_LIFETIME
        )
    )
    return token


def get_signed_in_user(
    session: Session, token: str | None, now: datetime
) -> SignedInUser:
    user_session = session.scalar(
        select(UserSession)
        .where(
            UserSession.token_hash == _hash(token or ""), UserSession.expires_at > now
        )
        .join(UserSession.user)
        .where(User.is_active)
        .options(joinedload(UserSession.user))
    )
    if user_session is None:
        message = "Sign in to continue."
        raise NotSignedIn(message)
    user = user_session.user
    return to_signed_in_user(user)


def to_signed_in_user(user: User) -> SignedInUser:
    return SignedInUser(
        id=user.id,
        name=user.name,
        role=user.role,
        is_demo=user.is_demo,
        must_change_password=user.must_change_password,
    )


def end_session(session: Session, token: str | None) -> None:
    session.execute(
        delete(UserSession).where(UserSession.token_hash == _hash(token or ""))
    )


def end_sessions_of(
    session: Session, user_id: int, *, except_token: str | None = None
) -> None:
    """Sign a user out everywhere, optionally except in the browser they are using."""
    session.execute(
        delete(UserSession).where(
            UserSession.user_id == user_id,
            UserSession.token_hash != _hash(except_token or ""),
        )
    )


def _normalise(username: str) -> str:
    return username.strip().lower()


def _hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def _hash_source(username: str, address: str) -> str:
    return _hash(f"{_normalise(username)}\n{address}")
