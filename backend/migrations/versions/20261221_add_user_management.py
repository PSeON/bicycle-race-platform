"""add user management

The administrator, the owner and commissaires of each race, and accounts that are deactivated or
need a new password. The previous release keeps working: new columns are optional or have a
default. It cannot read the role of the administrator, so add that account only once this
release runs. Races it creates in the meantime have no owner until the administrator sets one.
"""

import sqlalchemy as sa
from alembic import op

revision: str = "c3a95e1f7b08"
down_revision: str | None = "8c41f0b7d2e6"
branch_labels: str | None = None
depends_on: str | None = None


def upgrade() -> None:
    op.add_column(
        "user",
        sa.Column(
            "must_change_password",
            sa.Boolean(),
            server_default=sa.false(),
            nullable=False,
        ),
    )
    op.add_column(
        "user",
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
    )
    op.drop_constraint(op.f("ck_user_role"), "user", type_="check")
    op.create_check_constraint(
        op.f("ck_user_role"),
        "user",
        "role IN ('organiser', 'commissaire', 'admin')",
        postgresql_not_valid=True,
    )

    op.add_column("race", sa.Column("owner_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        op.f("fk_race_owner_id"),
        "race",
        "user",
        ["owner_id"],
        ["id"],
        postgresql_not_valid=True,
    )
    op.create_table(
        "race_commissaire",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("race_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["race_id"],
            ["race.id"],
            name=op.f("fk_race_commissaire_race_id"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["user.id"], name=op.f("fk_race_commissaire_user_id")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_race_commissaire")),
        sa.UniqueConstraint(
            "race_id", "user_id", name=op.f("uq_race_commissaire_race_id_user_id")
        ),
    )
    op.create_index(
        op.f("ix_race_commissaire_user_id"), "race_commissaire", ["user_id"]
    )

    with op.get_context().autocommit_block():
        op.execute('ALTER TABLE "user" VALIDATE CONSTRAINT ck_user_role')
        op.execute("ALTER TABLE race VALIDATE CONSTRAINT fk_race_owner_id")
        op.create_index(
            op.f("ix_race_owner_id"),
            "race",
            ["owner_id"],
            postgresql_concurrently=True,
        )
        op.create_index(
            "uq_user_admin",
            "user",
            ["role"],
            unique=True,
            postgresql_where=sa.text("role = 'admin'"),
            postgresql_concurrently=True,
        )

    # Nobody loses access: whoever created a race owns it, and every commissaire keeps every race.
    # There are only a few races, so one step is enough.
    op.execute(
        """
        UPDATE race SET owner_id = (
            SELECT entry.user_id
            FROM change_log_entry AS entry
            JOIN "user" ON "user".id = entry.user_id AND "user".role = 'organiser'
            WHERE entry.race_id = race.id AND entry.action = 'created the race'
            ORDER BY entry.id
            LIMIT 1
        )
        WHERE owner_id IS NULL
        """
    )
    op.execute(
        """
        INSERT INTO race_commissaire (race_id, user_id)
        SELECT race.id, "user".id
        FROM race CROSS JOIN "user"
        WHERE "user".role = 'commissaire'
        ON CONFLICT DO NOTHING
        """
    )


def downgrade() -> None:
    op.drop_table("race_commissaire")
    op.drop_column("race", "owner_id")
    op.drop_index("uq_user_admin", table_name="user")
    op.execute("DELETE FROM \"user\" WHERE role = 'admin'")
    op.drop_constraint(op.f("ck_user_role"), "user", type_="check")
    op.create_check_constraint(
        op.f("ck_user_role"), "user", "role IN ('organiser', 'commissaire')"
    )
    op.drop_column("user", "is_active")
    op.drop_column("user", "must_change_password")
