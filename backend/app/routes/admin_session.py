"""Signing in and out, and changing one's own password."""

from datetime import UTC, datetime
from http import HTTPStatus

from fastapi import APIRouter, Request, Response

from app.data.models import Role
from app.routes.dependencies import SESSION_COOKIE, ClientAddress, Sessions, SessionUser
from app.routes.messages import Message, Password
from app.services.accounts import (
    SESSION_LIFETIME,
    change_password,
    check_sign_in_allowed,
    end_session,
    find_user,
    get_account,
    record_failed_sign_in,
    start_session,
)
from app.services.errors import InvalidInput, WrongCredentials
from app.services.passwords import hash_password, is_password_correct

# The browser sends the cookie only to the administration part of the API.
_COOKIE_PATH = "/api/admin"

router = APIRouter(prefix="/session", tags=["session"])


class SignInInput(Message):
    username: str
    password: str


class UserOutput(Message):
    name: str
    role: Role
    # Only demo accounts can simulate a stage.
    is_demo: bool
    # Nothing else works until they choose a new one.
    must_change_password: bool


@router.post("")
def post_session(
    body: SignInInput,
    request: Request,
    response: Response,
    address: ClientAddress,
    sessions: Sessions,
) -> UserOutput:
    now = datetime.now(UTC)
    with sessions.begin() as session:
        check_sign_in_allowed(session, username=body.username, address=address, now=now)
        user = find_user(session, body.username)
    if user is not None and not user.is_active:
        user = None

    # Slow on purpose, so it runs between the transactions.
    is_correct = is_password_correct(
        body.password, user.password_hash if user else None
    )

    with sessions.begin() as session:
        if user is not None and is_correct:
            token = start_session(
                session,
                user_id=user.id,
                username=body.username,
                address=address,
                now=now,
            )
        else:
            token = None
            record_failed_sign_in(
                session, username=body.username, address=address, now=now
            )

    # Raised only now, because an error inside the transaction would undo the record.
    if user is None or token is None:
        message = "The username or password is wrong."
        raise WrongCredentials(message)

    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(SESSION_LIFETIME.total_seconds()),
        path=_COOKIE_PATH,
        httponly=True,
        samesite="lax",
        # The origin comes from the browser itself, so it shows whether the site uses HTTPS.
        secure=request.headers.get("origin", "").startswith("https://"),
    )
    return UserOutput.model_validate(user)


@router.get("")
def get_session(user: SessionUser) -> UserOutput:
    return UserOutput.model_validate(user)


class PasswordInput(Message):
    current_password: str
    new_password: Password


@router.put("/password")
def put_password(
    body: PasswordInput,
    request: Request,
    user: SessionUser,
    address: ClientAddress,
    sessions: Sessions,
) -> UserOutput:
    """Change one's own password, and sign out everywhere else."""
    now = datetime.now(UTC)
    with sessions() as session:
        account = get_account(session, user.id)
        # Someone at an unlocked computer must not be able to guess it either.
        check_sign_in_allowed(
            session, username=account.username, address=address, now=now
        )

    # Slow on purpose, so both run outside the transactions.
    if not is_password_correct(body.current_password, account.password_hash):
        with sessions.begin() as session:
            record_failed_sign_in(
                session, username=account.username, address=address, now=now
            )
        raise InvalidInput([(("current_password",), "This password is wrong.")])
    if body.new_password == body.current_password:
        message = "Choose a password that differs from the current one."
        raise InvalidInput([(("new_password",), message)])
    password_hash = hash_password(body.new_password)

    with sessions.begin() as session:
        changed = change_password(
            session,
            user_id=user.id,
            password_hash=password_hash,
            token=request.cookies.get(SESSION_COOKIE),
        )
        return UserOutput.model_validate(changed)


@router.delete("", status_code=HTTPStatus.NO_CONTENT)
def delete_session(request: Request, response: Response, sessions: Sessions) -> None:
    with sessions.begin() as session:
        end_session(session, request.cookies.get(SESSION_COOKIE))
    response.delete_cookie(
        SESSION_COOKIE, path=_COOKIE_PATH, httponly=True, samesite="lax"
    )
