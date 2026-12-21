"""Accounts of organisers and commissaires, and who works with which race."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, status
from pydantic import Field, StrictBool, field_validator

from app.data.models import Role
from app.routes.admin_races import RaceOutput
from app.routes.dependencies import CurrentAdmin, CurrentOrganiser, Sessions
from app.routes.messages import Id, Message, Name, Password, Username, require_value
from app.services.passwords import hash_password
from app.services.users import (
    check_can_create,
    create_user,
    get_users,
    reset_password,
    set_commissaires,
    set_owner,
    update_user,
)

router = APIRouter(tags=["users"])


class AccountInput(Message):
    username: Username
    name: Name
    role: Role
    # Works only for choosing another one.
    password: Password


class AccountChanges(Message):
    """Only the details to change."""

    name: Name | None = None
    is_active: StrictBool | None = None

    @field_validator("name", "is_active")
    @classmethod
    def check_present[T](cls, value: T | None) -> T:
        return require_value(value)


class AccountOutput(Message):
    id: int
    username: str
    name: str
    role: Role
    is_active: bool
    # They have not chosen their own password yet.
    must_change_password: bool


class PasswordResetInput(Message):
    password: Password


class CommissairesInput(Message):
    user_ids: Annotated[list[Id], Field(max_length=100)]


class OwnerInput(Message):
    user_id: Id


@router.get("/users")
def list_users(user: CurrentOrganiser, sessions: Sessions) -> list[AccountOutput]:
    """Return every account to the administrator, and the active commissaires to organisers."""
    with sessions() as session:
        return [
            AccountOutput.model_validate(account)
            for account in get_users(session, user=user)
        ]


@router.post("/users", status_code=status.HTTP_201_CREATED)
def post_user(
    body: AccountInput, user: CurrentOrganiser, sessions: Sessions
) -> AccountOutput:
    """Add a commissaire, or as the administrator also an organiser."""
    check_can_create(body.role, user)
    # Slow on purpose, so it runs before the transaction.
    password_hash = hash_password(body.password)
    with sessions.begin() as session:
        account = create_user(
            session,
            username=body.username,
            name=body.name,
            role=body.role,
            password_hash=password_hash,
            by=user,
            now=datetime.now(UTC),
        )
        return AccountOutput.model_validate(account)


@router.patch("/users/{user_id}")
def patch_user(
    user_id: int, body: AccountChanges, user: CurrentAdmin, sessions: Sessions
) -> AccountOutput:
    with sessions.begin() as session:
        account = update_user(
            session,
            user_id=user_id,
            name=body.name,
            is_active=body.is_active,
            by=user,
            now=datetime.now(UTC),
        )
        return AccountOutput.model_validate(account)


@router.put("/users/{user_id}/password")
def put_user_password(
    user_id: int, body: PasswordResetInput, user: CurrentAdmin, sessions: Sessions
) -> AccountOutput:
    """Give someone a new first password, and sign them out."""
    password_hash = hash_password(body.password)
    with sessions.begin() as session:
        account = reset_password(
            session,
            user_id=user_id,
            password_hash=password_hash,
            by=user,
            now=datetime.now(UTC),
        )
        return AccountOutput.model_validate(account)


@router.put("/races/{slug}/commissaires")
def put_commissaires(
    slug: str, body: CommissairesInput, user: CurrentOrganiser, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = set_commissaires(
            session,
            slug=slug,
            user_ids=body.user_ids,
            by=user,
            now=datetime.now(UTC),
        )
        return RaceOutput.from_race(race)


@router.put("/races/{slug}/owner")
def put_owner(
    slug: str, body: OwnerInput, user: CurrentAdmin, sessions: Sessions
) -> RaceOutput:
    with sessions.begin() as session:
        race = set_owner(
            session, slug=slug, user_id=body.user_id, by=user, now=datetime.now(UTC)
        )
        return RaceOutput.from_race(race)
