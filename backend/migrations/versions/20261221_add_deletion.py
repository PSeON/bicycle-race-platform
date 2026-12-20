"""add deletion

Anonymous teams and riders, and the names of deleted races in the change log. Only adds
columns, so the previous release keeps working.
"""

import sqlalchemy as sa
from alembic import op

revision: str = "5d7c2e9a41b3"
down_revision: str | None = "1b023acc5501"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column(
        "team",
        sa.Column(
            "is_anonymous", sa.Boolean(), server_default=sa.false(), nullable=False
        ),
    )
    op.add_column(
        "rider",
        sa.Column(
            "is_anonymous", sa.Boolean(), server_default=sa.false(), nullable=False
        ),
    )
    op.add_column("change_log_entry", sa.Column("race_name", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("change_log_entry", "race_name")
    op.drop_column("rider", "is_anonymous")
    op.drop_column("team", "is_anonymous")
