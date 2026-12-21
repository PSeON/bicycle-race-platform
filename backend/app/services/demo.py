"""Accounts for trying the app. They exist only in demo mode (SEC-10)."""

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.data.models import Role, User
from app.services.accounts import (
    SignedInUser,
    create_account,
    find_user,
    has_admin,
    to_signed_in_user,
)
from app.services.passwords import hash_password

# Public on purpose, and also listed in README.md.
DEMO_ACCOUNTS = (
    ("admin", "Agnes Lind", Role.ADMIN, "admin-demo"),
    ("organiser", "Olivia Marsh", Role.ORGANISER, "organiser-demo"),
    # Runs a race of their own, which shows that organisers do not see each other's.
    ("organiser2", "Oscar Brandt", Role.ORGANISER, "organiser2-demo"),
    ("commissaire", "Conrad Vale", Role.COMMISSAIRE, "commissaire-demo"),
)


def add_demo_accounts(session: Session) -> None:
    for username, name, role, password in DEMO_ACCOUNTS:
        if role is Role.ADMIN and has_admin(session):
            continue
        if find_user(session, username) is None:
            create_account(
                session,
                username=username,
                name=name,
                role=role,
                password_hash=hash_password(password),
                is_demo=True,
            )


def get_demo_user(session: Session, username: str) -> SignedInUser:
    user = find_user(session, username)
    if user is None or not user.is_demo:
        message = f"There is no demo account {username}"
        raise LookupError(message)
    return to_signed_in_user(user)


def has_demo_accounts(session: Session) -> bool:
    return session.scalar(select(exists().where(User.is_demo))) is True
