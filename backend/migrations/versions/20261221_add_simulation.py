"""add simulation

The planned steps of the race simulation. Only adds a table, so the previous release keeps
working.
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "8c41f0b7d2e6"
down_revision: str | None = "5d7c2e9a41b3"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.create_table(
        "simulation_step",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("stage_id", sa.Integer(), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "action",
            sa.Enum(
                "passages",
                "finish",
                name="action",
                native_enum=False,
                create_constraint=True,
                length=40,
            ),
            nullable=False,
        ),
        sa.Column("payload", postgresql.JSONB(), nullable=False),
        sa.Column("is_done", sa.Boolean(), nullable=False),
        sa.ForeignKeyConstraint(
            ["stage_id"],
            ["stage.id"],
            name=op.f("fk_simulation_step_stage_id"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["user.id"], name=op.f("fk_simulation_step_user_id")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_simulation_step")),
        sa.UniqueConstraint(
            "stage_id", "order", name=op.f("uq_simulation_step_stage_id_order")
        ),
    )
    op.create_index(
        op.f("ix_simulation_step_due_at"),
        "simulation_step",
        ["due_at"],
        postgresql_where=sa.text("NOT is_done"),
    )
    op.create_index(op.f("ix_simulation_step_user_id"), "simulation_step", ["user_id"])


def downgrade() -> None:
    op.drop_table("simulation_step")
