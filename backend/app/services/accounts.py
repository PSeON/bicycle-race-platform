"""Accounts and sessions of organisers and commissaires."""

import hashlib
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import delete, func, select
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
) -> User:
    user = User(
        username=_normalise(username),
        name=name,
        role=role,
        password_hash=password_hash,
        is_demo=is_demo,
    )
    session.add(user)
    return user


def find_user(session: Session, username: str) -> User | None:
    return session.scalar(select(User).where(User.username == _normalise(username)))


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
        .options(joinedload(UserSession.user))
    )
    if user_session is None:
        message = "Sign in to continue."
        raise NotSignedIn(message)
    user = user_session.user
    return to_signed_in_user(user)


def to_signed_in_user(user: User) -> SignedInUser:
    return SignedInUser(
        id=user.id, name=user.name, role=user.role, is_demo=user.is_demo
    )


def end_session(session: Session, token: str | None) -> None:
    session.execute(
        delete(UserSession).where(UserSession.token_hash == _hash(token or ""))
    )


def _normalise(username: str) -> str:
    return username.strip().lower()


def _hash(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def _hash_source(username: str, address: str) -> str:
    return _hash(f"{_normalise(username)}\n{address}")
