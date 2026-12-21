"""Runs the race simulation beside the API. Only demo mode needs it."""

import logging
from collections.abc import Generator
from contextlib import contextmanager
from datetime import UTC, datetime
from threading import Event, Thread

from sqlalchemy.orm import Session, sessionmaker

from app.services.simulation import run_next_step

logger = logging.getLogger("app.simulation")

_SECONDS_BETWEEN_CHECKS = 1
_SECONDS_AFTER_AN_ERROR = 10


@contextmanager
def run_simulations(sessions: sessionmaker[Session]) -> Generator[None]:
    """Carry out steps in the background until the API stops."""
    stop = Event()
    thread = Thread(target=_run, args=(sessions, stop), name="simulation", daemon=True)
    thread.start()
    try:
        yield
    finally:
        stop.set()
        thread.join()


def _run(sessions: sessionmaker[Session], stop: Event) -> None:
    pause = _SECONDS_BETWEEN_CHECKS
    while not stop.wait(pause):
        pause = _SECONDS_BETWEEN_CHECKS
        try:
            # Each step has its own transaction. After a restart, several can be due.
            while not stop.is_set() and _run_step(sessions):
                pass
        except Exception:
            # Nobody else would notice, and the next try may work, such as after the database
            # restarted. The step is still planned, because its transaction was undone.
            logger.exception("A step of the simulation failed")
            pause = _SECONDS_AFTER_AN_ERROR


def _run_step(sessions: sessionmaker[Session]) -> bool:
    with sessions.begin() as session:
        return run_next_step(session, datetime.now(UTC))
