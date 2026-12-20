"""Accounts for trying the app. They exist only in demo mode (SEC-10)."""

from sqlalchemy import exists, select
from sqlalchemy.orm import Session

from app.data.models import Role, User
from app.services.accounts import create_account, find_user
from app.services.passwords import hash_password

# Public on purpose, and also listed in docs/demo-credentials.md.
DEMO_ACCOUNTS = (
    ("organiser", "Olivia Marsh", Role.ORGANISER, "organiser-demo"),
    ("commissaire", "Conrad Vale", Role.COMMISSAIRE, "commissaire-demo"),
)


def add_demo_accounts(session: Session) -> None:
    for username, name, role, password in DEMO_ACCOUNTS:
        if find_user(session, username) is None:
            create_account(
                session,
                username=username,
                name=name,
                role=role,
                password_hash=hash_password(password),
                is_demo=True,
            )


def has_demo_accounts(session: Session) -> bool:
    return session.scalar(select(exists().where(User.is_demo))) is True
