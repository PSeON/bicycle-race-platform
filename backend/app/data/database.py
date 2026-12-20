"""Opens the connection to the database."""

from collections.abc import Generator
from contextlib import contextmanager

from sqlalchemy import URL, create_engine
from sqlalchemy.orm import Session, sessionmaker


@contextmanager
def open_sessions(url: URL) -> Generator[sessionmaker[Session]]:
    """Provide database sessions, and close all connections at the end."""
    engine = create_engine(
        url,
        # A connection can break while idle, for example when the database restarts.
        pool_pre_ping=True,
        # Keeps private values, such as hashes, out of error messages and logs (OPS-5).
        hide_parameters=True,
    )
    try:
        yield sessionmaker(engine, expire_on_commit=False)
    finally:
        engine.dispose()


@contextmanager
def open_snapshot(sessions: sessionmaker[Session]) -> Generator[Session]:
    """Provide a read-only session in which all queries see the same moment (INT-1).

    By default, a save between two queries could combine old results with new standings.
    """
    with sessions() as session:
        session.connection(
            execution_options={
                "isolation_level": "REPEATABLE READ",
                "postgresql_readonly": True,
            }
        )
        yield session
