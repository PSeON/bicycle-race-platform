import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from app import prepare
from app.data.models import Base, User
from app.services.demo import add_demo_accounts
from app.settings import Settings


@pytest.fixture
def environment(
    settings: Settings, sessions: sessionmaker[Session], monkeypatch: pytest.MonkeyPatch
) -> pytest.MonkeyPatch:
    monkeypatch.setenv("DATABASE_NAME", "races_test")
    return monkeypatch


def test_preparing_twice_changes_nothing(
    environment: pytest.MonkeyPatch, sessions: sessionmaker[Session]
) -> None:
    def count_rows() -> dict[str, int | None]:
        with sessions() as session:
            return {
                table.name: session.scalar(select(func.count()).select_from(table))
                for table in Base.metadata.sorted_tables
            }

    assert prepare.main() == 0
    prepared = count_rows()
    assert prepared["race"] == 5

    assert prepare.main() == 0
    assert count_rows() == prepared

    with sessions() as session:
        usernames = session.scalars(select(User.username).order_by(User.username)).all()
    assert usernames == ["admin", "commissaire", "organiser", "organiser2"]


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
