"""Prepares the database before the API starts: python -m app.prepare"""

import logging
import sys
from datetime import UTC, datetime
from pathlib import Path

from alembic import command
from alembic.config import Config

from app.data.database import open_sessions
from app.seed.races import add_seed_races, has_races
from app.services.demo import add_demo_accounts, get_demo_user, has_demo_accounts
from app.settings import SettingsError, read_settings

logger = logging.getLogger("app.prepare")

PROJECT_FILE = Path(__file__).parents[1] / "pyproject.toml"


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    try:
        settings = read_settings()
    except SettingsError as error:
        logger.error("%s", error)
        return 1

    command.upgrade(Config(toml_file=PROJECT_FILE), "head")

    with open_sessions(settings.database_url) as sessions, sessions.begin() as session:
        if settings.is_demo:
            add_demo_accounts(session)
            # Only once, so a restart never changes or repeats anything (OPS-1).
            if not has_races(session):
                logger.info("Adding demo races")
                add_seed_races(
                    session,
                    today=datetime.now(UTC).date(),
                    organiser=get_demo_user(session, "organiser"),
                    other_organiser=get_demo_user(session, "organiser2"),
                    commissaire=get_demo_user(session, "commissaire"),
                )
        elif has_demo_accounts(session):
            logger.error(
                "This database has demo accounts, which are allowed only in demo mode"
            )
            return 1

    logger.info("The database is ready")
    return 0


if __name__ == "__main__":
    sys.exit(main())
