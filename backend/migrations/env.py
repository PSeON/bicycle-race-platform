"""Runs migrations. Alembic calls this file."""

from alembic import context
from sqlalchemy import create_engine

from app.data.models import Base
from app.settings import read_settings

engine = create_engine(
    # Tests pass their own address.
    context.config.attributes.get("database_url") or read_settings().database_url,
    # Give up quickly instead of making visitors wait behind a migration.
    connect_args={"options": "-c lock_timeout=3000"},
)

with engine.connect() as connection:
    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        transaction_per_migration=True,
    )
    with context.begin_transaction():
        context.run_migrations()
engine.dispose()
