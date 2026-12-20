from alembic import command
from sqlalchemy import Engine, inspect

from app.data.models import Base
from app.settings import Settings
from tests.conftest import build_alembic_config


def test_migrations_create_exactly_the_tables_of_the_models(settings: Settings) -> None:
    # Fails with the list of differences if a model changed without a migration.
    command.check(build_alembic_config(settings.database_url))


def test_fixed_values_are_checked_by_the_database(
    settings: Settings, engine: Engine
) -> None:
    inspector = inspect(engine)
    missing = {
        f"{table.name}.{column.name}"
        for table in Base.metadata.tables.values()
        for column in table.columns
        if hasattr(column.type, "enum_class")
        and f"ck_{table.name}_{column.name}"
        not in {check["name"] for check in inspector.get_check_constraints(table.name)}
    }

    assert missing == set()
