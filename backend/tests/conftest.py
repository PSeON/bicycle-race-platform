"""Gives tests a real PostgreSQL database, separate from the one used for development."""

from collections.abc import Iterator
from dataclasses import replace

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, func, select, text
from sqlalchemy.orm import Session, sessionmaker

from app.data.database import open_sessions
from app.data.models import Base, Role
from app.main import create_app
from app.prepare import PROJECT_FILE
from app.services.accounts import create_account
from app.services.passwords import hash_password
from app.settings import Settings, read_settings

ORIGIN = "http://testserver"
PASSWORD = "correct password"  # noqa: S105 - test value


@pytest.fixture(scope="session")
def settings() -> Settings:
    """Return settings for an empty test database with the current schema."""
    development = read_settings()
    url = development.database_url.set(database="races_test")
    server = create_engine(development.database_url, isolation_level="AUTOCOMMIT")
    with server.connect() as connection:
        connection.execute(text("DROP DATABASE IF EXISTS races_test WITH (FORCE)"))
        connection.execute(text("CREATE DATABASE races_test"))
        # Losing test data in a crash does no harm, and saving gets faster.
        connection.execute(
            text("ALTER DATABASE races_test SET synchronous_commit = off")
        )
    server.dispose()
    command.upgrade(build_alembic_config(url), "head")
    return replace(development, database_url=url)


def build_alembic_config(url: object) -> Config:
    config = Config(toml_file=PROJECT_FILE)
    config.attributes["database_url"] = url
    return config


@pytest.fixture(scope="session")
def engine(settings: Settings) -> Iterator[Engine]:
    engine = create_engine(settings.database_url)
    yield engine
    engine.dispose()


@pytest.fixture
def empty_database(engine: Engine) -> None:
    """Remove all rows, and start ids from 1 again.

    This is much faster than TRUNCATE, which creates new files for every table.
    """
    with engine.begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            connection.execute(table.delete())
            sequence = func.pg_get_serial_sequence(f'"{table.name}"', "id")
            connection.execute(select(func.setval(sequence, 1, False)))


@pytest.fixture
def sessions(
    settings: Settings, empty_database: None
) -> Iterator[sessionmaker[Session]]:
    with open_sessions(settings.database_url) as sessions:
        yield sessions


@pytest.fixture
def client(settings: Settings, empty_database: None) -> Iterator[TestClient]:
    """Return a browser that uses the app from its own address."""
    with TestClient(
        create_app(settings), headers={"Origin": ORIGIN}, raise_server_exceptions=False
    ) as client:
        yield client


@pytest.fixture(scope="session")
def password_hash() -> str:
    """Hash the password only once, because hashing is slow on purpose."""
    return hash_password(PASSWORD)


@pytest.fixture
def accounts(sessions: sessionmaker[Session], password_hash: str) -> None:
    """Add one account for each role, named like the role."""
    with sessions.begin() as session:
        for role in Role:
            create_account(
                session,
                username=role,
                name=f"Test {role}",
                role=role,
                password_hash=password_hash,
            )


def sign_in(client: TestClient, role: Role) -> None:
    credentials = {"username": role, "password": PASSWORD}
    assert client.post("/api/admin/session", json=credentials).status_code == 200


@pytest.fixture
def commissaire(client: TestClient, accounts: None) -> TestClient:
    sign_in(client, Role.COMMISSAIRE)
    return client


@pytest.fixture
def organiser(client: TestClient, accounts: None) -> TestClient:
    sign_in(client, Role.ORGANISER)
    return client
