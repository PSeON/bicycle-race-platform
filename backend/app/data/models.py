"""The database tables. Keys and rules are explained in docs/3-architecture.md."""

from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any, ClassVar

from sqlalchemy import (
    ARRAY,
    CheckConstraint,
    Column,
    DateTime,
    Enum,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    MetaData,
    Numeric,
    Table,
    Text,
    UniqueConstraint,
    false,
    true,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from app.domain.race import (
    ClimbCategory,
    LocationKind,
    Outcome,
    PenaltyType,
    Progress,
    RaceFormat,
    ResultStatus,
    StageType,
)
from app.domain.standings import ClassificationKind


class SimulatedAction(StrEnum):
    PASSAGES = "passages"
    FINISH = "finish"


class Role(StrEnum):
    ORGANISER = "organiser"
    COMMISSAIRE = "commissaire"
    ADMIN = "admin"


class Base(DeclarativeBase):
    metadata = MetaData(
        naming_convention={
            "ix": "ix_%(table_name)s_%(column_0_N_name)s",
            "uq": "uq_%(table_name)s_%(column_0_N_name)s",
            "ck": "ck_%(table_name)s_%(constraint_name)s",
            "fk": "fk_%(table_name)s_%(column_0_N_name)s",
            "pk": "pk_%(table_name)s",
        }
    )
    type_annotation_map: ClassVar[dict[Any, Any]] = {
        str: Text,
        datetime: DateTime(timezone=True),
        Decimal: Numeric(6, 1),
        list[int]: ARRAY(Integer),
    }


def _choice(values: type[StrEnum], name: str) -> Enum:
    """Store a fixed set of values as text with a check, which is easy to extend later."""
    return Enum(
        values,
        name=name,
        native_enum=False,
        create_constraint=True,
        length=40,
        values_callable=lambda members: [member.value for member in members],
    )


# Setup

# The commissaires who may record the results of a race.
race_commissaire = Table(
    "race_commissaire",
    Base.metadata,
    Column("id", Integer, primary_key=True),
    Column("race_id", ForeignKey("race.id", ondelete="CASCADE"), nullable=False),
    Column("user_id", ForeignKey("user.id"), nullable=False, index=True),
    UniqueConstraint("race_id", "user_id"),
)


class RaceSeries(Base):
    __tablename__ = "race_series"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    description: Mapped[str | None]

    races: Mapped[list[Race]] = relationship(
        back_populates="series", lazy="raise", passive_deletes=True
    )


class Race(Base):
    __tablename__ = "race"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(unique=True)
    series_id: Mapped[int | None] = mapped_column(
        ForeignKey("race_series.id", ondelete="SET NULL"), index=True
    )
    # The organiser who runs it. Without one, only the administrator sees it.
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("user.id"), index=True)
    name: Mapped[str]
    format: Mapped[RaceFormat] = mapped_column(_choice(RaceFormat, "format"))
    start_date: Mapped[date]
    end_date: Mapped[date]
    is_published: Mapped[bool] = mapped_column(default=False)
    progress: Mapped[Progress] = mapped_column(
        _choice(Progress, "progress"), default=Progress.UPCOMING
    )
    youth_born_on_or_after: Mapped[date | None]
    version: Mapped[int] = mapped_column(default=1)

    series: Mapped[RaceSeries | None] = relationship(
        back_populates="races", lazy="raise"
    )
    owner: Mapped[User | None] = relationship(lazy="raise")
    commissaires: Mapped[list[User]] = relationship(
        secondary=race_commissaire, lazy="raise", order_by="User.name, User.id"
    )
    stages: Mapped[list[Stage]] = relationship(
        back_populates="race",
        lazy="raise",
        cascade="all, delete-orphan",
        order_by="Stage.number",
    )
    team_entries: Mapped[list[TeamEntry]] = relationship(
        back_populates="race", lazy="raise", cascade="all, delete-orphan"
    )

    __table_args__ = (CheckConstraint("end_date >= start_date", name="dates"),)


class Stage(Base):
    __tablename__ = "stage"

    id: Mapped[int] = mapped_column(primary_key=True)
    race_id: Mapped[int] = mapped_column(ForeignKey("race.id", ondelete="CASCADE"))
    number: Mapped[int]
    date: Mapped[date]
    start_time: Mapped[datetime]
    start_city: Mapped[str]
    start_country: Mapped[str]
    finish_city: Mapped[str]
    finish_country: Mapped[str]
    distance_km: Mapped[Decimal]
    type: Mapped[StageType] = mapped_column(_choice(StageType, "type"))
    progress: Mapped[Progress] = mapped_column(
        _choice(Progress, "progress"), default=Progress.UPCOMING
    )

    race: Mapped[Race] = relationship(back_populates="stages", lazy="raise")
    locations: Mapped[list[ScoringLocation]] = relationship(
        back_populates="stage",
        lazy="raise",
        cascade="all, delete-orphan",
        order_by="ScoringLocation.km, ScoringLocation.id",
    )
    results: Mapped[ResultSet | None] = relationship(
        back_populates="stage", lazy="raise", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("race_id", "number"),
        CheckConstraint("number > 0", name="number"),
        CheckConstraint("distance_km > 0", name="distance"),
    )


class ScoringLocation(Base):
    __tablename__ = "scoring_location"

    id: Mapped[int] = mapped_column(primary_key=True)
    stage_id: Mapped[int] = mapped_column(
        ForeignKey("stage.id", ondelete="CASCADE"), index=True
    )
    kind: Mapped[LocationKind] = mapped_column(_choice(LocationKind, "kind"))
    name: Mapped[str]
    km: Mapped[Decimal]
    climb_category: Mapped[ClimbCategory | None] = mapped_column(
        _choice(ClimbCategory, "climb_category")
    )
    points: Mapped[list[int]]
    bonuses: Mapped[list[int]]

    stage: Mapped[Stage] = relationship(back_populates="locations", lazy="raise")

    __table_args__ = (
        Index(
            "uq_scoring_location_finish",
            "stage_id",
            unique=True,
            postgresql_where="kind = 'finish'",
        ),
        CheckConstraint("km >= 0", name="km"),
        CheckConstraint(
            "(kind = 'climb') = (climb_category IS NOT NULL)", name="category_of_climbs"
        ),
    )


class Team(Base):
    __tablename__ = "team"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    code: Mapped[str]
    country: Mapped[str]
    # Its details were deleted, but its results stay (PRV-6).
    is_anonymous: Mapped[bool] = mapped_column(default=False, server_default=false())


class Rider(Base):
    __tablename__ = "rider"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    nationality: Mapped[str]
    # Of an anonymous rider, a stand-in that only tells whether they were young enough.
    date_of_birth: Mapped[date]
    # Their details were deleted, but their results stay (PRV-6).
    is_anonymous: Mapped[bool] = mapped_column(default=False, server_default=false())


class TeamEntry(Base):
    __tablename__ = "team_entry"

    id: Mapped[int] = mapped_column(primary_key=True)
    race_id: Mapped[int] = mapped_column(ForeignKey("race.id", ondelete="CASCADE"))
    team_id: Mapped[int] = mapped_column(ForeignKey("team.id"), index=True)

    race: Mapped[Race] = relationship(back_populates="team_entries", lazy="raise")
    team: Mapped[Team] = relationship(lazy="raise")
    riders: Mapped[list[StartListEntry]] = relationship(
        back_populates="team_entry",
        lazy="raise",
        cascade="all, delete-orphan",
        order_by="StartListEntry.start_number",
    )

    __table_args__ = (
        UniqueConstraint("race_id", "team_id"),
        # Lets start_list_entry refer to the entry together with its race.
        UniqueConstraint("id", "race_id"),
    )


class StartListEntry(Base):
    __tablename__ = "start_list_entry"

    id: Mapped[int] = mapped_column(primary_key=True)
    race_id: Mapped[int]
    team_entry_id: Mapped[int]
    rider_id: Mapped[int] = mapped_column(ForeignKey("rider.id"), index=True)
    start_number: Mapped[int]

    team_entry: Mapped[TeamEntry] = relationship(back_populates="riders", lazy="raise")
    rider: Mapped[Rider] = relationship(lazy="raise")

    __table_args__ = (
        ForeignKeyConstraint(
            ["team_entry_id", "race_id"],
            ["team_entry.id", "team_entry.race_id"],
            ondelete="CASCADE",
        ),
        Index(None, "team_entry_id", "race_id"),
        UniqueConstraint("race_id", "rider_id"),
        UniqueConstraint("race_id", "start_number"),
        CheckConstraint("start_number > 0", name="start_number"),
    )


# Results


class ResultSet(Base):
    __tablename__ = "result_set"

    id: Mapped[int] = mapped_column(primary_key=True)
    stage_id: Mapped[int] = mapped_column(
        ForeignKey("stage.id", ondelete="CASCADE"), unique=True
    )
    status: Mapped[ResultStatus] = mapped_column(
        _choice(ResultStatus, "status"), default=ResultStatus.PROVISIONAL
    )
    version: Mapped[int] = mapped_column(default=1)
    is_finish_recorded: Mapped[bool] = mapped_column(default=False)
    last_changed_at: Mapped[datetime]

    stage: Mapped[Stage] = relationship(back_populates="results", lazy="raise")
    outcomes: Mapped[list[StageOutcome]] = relationship(
        lazy="raise", cascade="all, delete-orphan"
    )
    passages: Mapped[list[Passage]] = relationship(
        lazy="raise", cascade="all, delete-orphan"
    )
    penalties: Mapped[list[Penalty]] = relationship(
        lazy="raise", cascade="all, delete-orphan", order_by="Penalty.id"
    )


class StageOutcome(Base):
    __tablename__ = "stage_outcome"

    id: Mapped[int] = mapped_column(primary_key=True)
    result_set_id: Mapped[int] = mapped_column(
        ForeignKey("result_set.id", ondelete="CASCADE")
    )
    start_list_entry_id: Mapped[int] = mapped_column(
        ForeignKey("start_list_entry.id"), index=True
    )
    outcome: Mapped[Outcome] = mapped_column(_choice(Outcome, "outcome"))
    position: Mapped[int | None]
    recorded_time: Mapped[int | None]
    awarded_time: Mapped[int | None]
    hundredths: Mapped[int | None]

    __table_args__ = (
        UniqueConstraint("result_set_id", "start_list_entry_id"),
        UniqueConstraint("result_set_id", "position"),
        CheckConstraint(
            "(outcome = 'finished') = (position IS NOT NULL)"
            " AND (outcome = 'finished') = (awarded_time IS NOT NULL)",
            name="finished_has_position_and_time",
        ),
        CheckConstraint("hundredths BETWEEN 0 AND 99", name="hundredths"),
    )


class Passage(Base):
    __tablename__ = "passage"

    id: Mapped[int] = mapped_column(primary_key=True)
    result_set_id: Mapped[int] = mapped_column(
        ForeignKey("result_set.id", ondelete="CASCADE"), index=True
    )
    location_id: Mapped[int] = mapped_column(
        ForeignKey("scoring_location.id", ondelete="CASCADE")
    )
    start_list_entry_id: Mapped[int] = mapped_column(
        ForeignKey("start_list_entry.id"), index=True
    )
    place: Mapped[int]

    __table_args__ = (
        UniqueConstraint("location_id", "start_list_entry_id"),
        UniqueConstraint("location_id", "place"),
    )


class Penalty(Base):
    __tablename__ = "penalty"

    id: Mapped[int] = mapped_column(primary_key=True)
    result_set_id: Mapped[int] = mapped_column(
        ForeignKey("result_set.id", ondelete="CASCADE"), index=True
    )
    start_list_entry_id: Mapped[int] = mapped_column(
        ForeignKey("start_list_entry.id"), index=True
    )
    type: Mapped[PenaltyType] = mapped_column(_choice(PenaltyType, "type"))
    amount: Mapped[int]
    reason: Mapped[str]

    __table_args__ = (
        CheckConstraint("amount > 0", name="amount"),
        CheckConstraint("reason <> ''", name="reason"),
    )


class Standings(Base):
    """A copy of calculated standings, which can be rebuilt from results at any time."""

    __tablename__ = "standings"

    id: Mapped[int] = mapped_column(primary_key=True)
    stage_id: Mapped[int] = mapped_column(ForeignKey("stage.id", ondelete="CASCADE"))
    kind: Mapped[ClassificationKind] = mapped_column(
        _choice(ClassificationKind, "kind")
    )
    status: Mapped[ResultStatus] = mapped_column(_choice(ResultStatus, "status"))
    rows: Mapped[list[dict[str, Any]]] = mapped_column(JSONB)

    __table_args__ = (UniqueConstraint("stage_id", "kind"),)


class SimulationStep(Base):
    """A result that the race simulation records once it is due."""

    __tablename__ = "simulation_step"

    id: Mapped[int] = mapped_column(primary_key=True)
    stage_id: Mapped[int] = mapped_column(ForeignKey("stage.id", ondelete="CASCADE"))
    # From 1. Each step is based on the version of the results that the one before left.
    order: Mapped[int]
    # The commissaire who started the simulation.
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), index=True)
    due_at: Mapped[datetime]
    action: Mapped[SimulatedAction] = mapped_column(_choice(SimulatedAction, "action"))
    # What to save, in the words of the domain.
    payload: Mapped[dict[str, Any]] = mapped_column(JSONB)
    is_done: Mapped[bool] = mapped_column(default=False)

    stage: Mapped[Stage] = relationship(lazy="raise")
    user: Mapped[User] = relationship(lazy="raise")

    __table_args__ = (
        UniqueConstraint("stage_id", "order"),
        Index(None, "due_at", postgresql_where="NOT is_done"),
    )


# Accounts and the change log


class User(Base):
    __tablename__ = "user"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str]
    role: Mapped[Role] = mapped_column(_choice(Role, "role"))
    password_hash: Mapped[str]
    # Someone else chose the password, so it works only for choosing a new one.
    must_change_password: Mapped[bool] = mapped_column(
        default=False, server_default=false()
    )
    # Accounts are never deleted, because the change log names them.
    is_active: Mapped[bool] = mapped_column(default=True, server_default=true())
    is_demo: Mapped[bool] = mapped_column(default=False)

    __table_args__ = (
        Index("uq_user_admin", "role", unique=True, postgresql_where="role = 'admin'"),
    )


class UserSession(Base):
    __tablename__ = "session"

    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(unique=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("user.id", ondelete="CASCADE"), index=True
    )
    expires_at: Mapped[datetime] = mapped_column(index=True)

    user: Mapped[User] = relationship(lazy="raise")


class FailedSignIn(Base):
    __tablename__ = "failed_sign_in"

    id: Mapped[int] = mapped_column(primary_key=True)
    # A hash of the username and network address, so neither is stored.
    source: Mapped[str]
    at: Mapped[datetime]

    __table_args__ = (Index(None, "source", "at"),)


class ChangeLogEntry(Base):
    __tablename__ = "change_log_entry"

    id: Mapped[int] = mapped_column(primary_key=True)
    race_id: Mapped[int | None] = mapped_column(ForeignKey("race.id"))
    # Kept when the race is deleted, which clears race_id.
    race_name: Mapped[str | None]
    at: Mapped[datetime]
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), index=True)
    action: Mapped[str]
    old_value: Mapped[Any | None] = mapped_column(JSONB(none_as_null=True))
    new_value: Mapped[Any | None] = mapped_column(JSONB(none_as_null=True))
    is_simulated: Mapped[bool] = mapped_column(default=False)

    user: Mapped[User] = relationship(lazy="raise")
    race: Mapped[Race | None] = relationship(lazy="raise")

    __table_args__ = (Index(None, "race_id", "at"),)
