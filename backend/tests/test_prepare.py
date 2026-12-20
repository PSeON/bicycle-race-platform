import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app import prepare
from app.data.models import User
from app.services.demo import add_demo_accounts
from app.settings import Settings


@pytest.fixture
def environment(
    settings: Settings, sessions: sessionmaker[Session], monkeypatch: pytest.MonkeyPatch
) -> pytest.MonkeyPatch:
    monkeypatch.setenv("DATABASE_NAME", "races_test")
    return monkeypatch


def test_preparing_twice_does_not_duplicate_demo_accounts(
    environment: pytest.MonkeyPatch, sessions: sessionmaker[Session]
) -> None:
    assert prepare.main() == 0
    assert prepare.main() == 0

    with sessions() as session:
        usernames = session.scalars(select(User.username).order_by(User.username)).all()
    assert usernames == ["commissaire", "organiser"]


def test_demo_accounts_are_refused_outside_demo_mode(
    environment: pytest.MonkeyPatch, settings: Settings, sessions: sessionmaker[Session]
) -> None:
    with sessions.begin() as session:
        add_demo_accounts(session)
    environment.setattr(
        prepare,
        "read_settings",
        lambda: Settings(database_url=settings.database_url, is_demo=False),
    )

    assert prepare.main() == 1


def test_default_password_stops_the_preparation_outside_demo_mode(
    environment: pytest.MonkeyPatch,
) -> None:
    environment.setenv("DEMO_MODE", "off")

    assert prepare.main() == 1
